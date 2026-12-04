import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { type FSWatcher } from 'chokidar';
import { CLIENTS_DIR } from '../config/paths.js';
import { loadConfig } from '../config/config-store.js';
import { loadState } from '../config/state-store.js';
import { listClientFiles } from '../config/client-profiles.js';
import type {
  AppConfig,
  SeedState,
  TorrentRuntimeState,
  SeedrStatus,
  TorrentListItem,
  AnnounceEvent,
  ClientProfile,
  EmulatorState,
} from '../types/index.js';
import { loadClientProfile } from '../emulation/profile-loader.js';
import { BandwidthDispatcher } from '../bandwidth/bandwidth-dispatcher.js';
import { Scheduler } from '../announce/scheduler.js';
import { announceForTorrent, pollScheduler } from '../announce/announce-runner.js';
import { ConnectionHandler } from '../network/connection-handler.js';
import type { ConnectionContext } from '../network/handshake.js';
import { PortCheckMonitor } from '../network/port-check-monitor.js';
import { EventLog } from '../events/event-log.js';
import { startTorrentWatcher } from '../torrents/torrent-watcher.js';
import { getDemoStatus, getDemoTorrentList } from '../demo/demo-status.js';
import { createLogger } from '../shared/logger.js';
import type { SeedContext } from './seed-context.js';
import { createConnectionContext } from './connection-context.js';
import { rebalanceActiveTorrents, rotateTorrents } from './slot-manager.js';
import { addTorrent, removeTorrent, findTorrentByPath, scanTorrents } from './torrent-registry.js';
import { buildStatus, buildTorrentList } from './status-view.js';
import { updateConfig } from './config-updater.js';
import { setTorrentPrivacy, setTorrentRatioTarget, setTorrentSeedTime } from './ratio-goal.js';
import type { PrivacyOverride } from './tracker-privacy.js';
import {
  announceStoppedForAll,
  persistState,
  registerSessionTorrents,
  resetForSession,
} from './session.js';
import { IntervalTimer } from './timers.js';
import { deleteCompletedTorrents } from './auto-delete.js';
import { tickSeedGoals } from './goal-tick.js';
import { accrueSeedTime } from './seed-goals.js';

const logger = createLogger('seed-manager');

const STATE_SAVE_INTERVAL = 60_000;
const POLL_INTERVAL = 1_000;
const STOP_ANNOUNCE_TIMEOUT = 10_000;
const GOAL_TICK_INTERVAL = 60_000;

export class SeedManager extends EventEmitter implements SeedContext {
  config!: AppConfig;
  state!: SeedState;
  profile!: ClientProfile;
  bandwidth!: BandwidthDispatcher;
  scheduler = new Scheduler();
  readonly eventLog = new EventLog();
  connection = new ConnectionHandler();
  torrents = new Map<string, TorrentRuntimeState>();
  emulatorStates = new Map<string, EmulatorState>();
  announceLocks = new Map<string, Promise<void>>();
  activatedAt = new Map<string, number>();
  running = false;

  readonly pollTimer = new IntervalTimer();
  readonly stateSaveTimer = new IntervalTimer();
  readonly rotationTimer = new IntervalTimer();
  readonly goalTimer = new IntervalTimer();
  private lastGoalTick = 0;
  private autoDeleting: Promise<void> | null = null;
  private stopping = false;
  private fileWatcher: FSWatcher | null = null;
  private startTime = 0;
  private portCheck = new PortCheckMonitor();
  readonly demoMode: boolean;

  constructor(demoMode = false) {
    super();
    this.demoMode = demoMode;
  }

  async init(): Promise<void> {
    this.config = loadConfig();
    this.state = loadState();
    this.profile = loadClientProfile(join(CLIENTS_DIR, this.config.client));

    this.bandwidth = new BandwidthDispatcher(this.config.minUploadRate, this.config.maxUploadRate);

    if (!this.demoMode) {
      scanTorrents(this);
      this.startFileWatcher();
    }

    logger.info(
      { client: this.config.client, port: this.config.port, demoMode: this.demoMode },
      'SeedManager initialized'
    );
  }

  async start(): Promise<void> {
    if (this.running || this.stopping) return;
    this.startTime = Date.now();

    resetForSession(this);
    this.rebalanceActiveTorrents();

    try {
      await this.connection.start(this.config.port);
      this.connection.setContext(this.createConnectionContext());

      this.running = true;
      this.bandwidth.start();
      registerSessionTorrents(this);

      this.startRotationTimer();
      this.pollTimer.start(() => pollScheduler(this), POLL_INTERVAL);
      this.stateSaveTimer.start(() => persistState(this), STATE_SAVE_INTERVAL);
      this.lastGoalTick = Date.now();
      this.goalTimer.start(() => this.runGoalTick(), GOAL_TICK_INTERVAL);

      this.emit('started');
      logger.info({ port: this.connection.port, ip: this.connection.externalIp }, 'Seeding started');

      this.runPortCheck();
    } catch (err) {
      await this.rollbackStart();
      throw err;
    }
  }

  private async rollbackStart(): Promise<void> {
    this.running = false;
    this.activatedAt.clear();
    this.scheduler.clear();
    this.clearTimers();

    try {
      this.bandwidth.stop();
    } catch {}

    try {
      await this.connection.stop();
    } catch (stopErr) {
      logger.error({ err: stopErr }, 'Failed to roll back connection handler after startup failure');
    }
  }

  async stop(): Promise<void> {
    if (!this.running || this.stopping) return;
    this.stopping = true;
    this.running = false;

    logger.info('Stopping seed manager...');

    this.clearTimers();
    accrueSeedTime(this.torrents.values(), Date.now() - this.lastGoalTick);
    await announceStoppedForAll(this, STOP_ANNOUNCE_TIMEOUT);

    this.bandwidth.stop();
    this.scheduler.clear();
    await this.connection.stop();

    persistState(this);

    this.stopping = false;
    this.emit('stopped');
    logger.info('Seed manager stopped');
  }

  async destroy(): Promise<void> {
    if (this.running) await this.stop();
    this.eventLog.destroy();
    if (this.fileWatcher) {
      await this.fileWatcher.close();
      this.fileWatcher = null;
    }
  }

  private clearTimers(): void {
    this.pollTimer.stop();
    this.stateSaveTimer.stop();
    this.rotationTimer.stop();
    this.goalTimer.stop();
  }

  runGoalTick(now = Date.now()): void {
    tickSeedGoals(this, now - this.lastGoalTick, now);
    this.lastGoalTick = now;
    void this.deleteCompletedTorrents();
  }

  deleteCompletedTorrents(): Promise<void> {
    this.autoDeleting ??= deleteCompletedTorrents(this).finally(() => {
      this.autoDeleting = null;
    });
    return this.autoDeleting;
  }

  startRotationTimer(): void {
    this.rotationTimer.stop();
    if (this.config.seedRotationInterval > 0 && this.config.simultaneousSeed !== -1) {
      this.rotationTimer.start(() => rotateTorrents(this), this.config.seedRotationInterval * 60 * 1000);
      logger.info({ intervalMin: this.config.seedRotationInterval }, 'Rotation timer started');
    }
  }

  private startFileWatcher(): void {
    this.fileWatcher = startTorrentWatcher({
      onAdd: (filePath) => this.addTorrent(filePath),
      onRemove: (filePath) => {
        const hash = findTorrentByPath(this, filePath);
        if (!hash) return;
        logger.info({ name: this.torrents.get(hash)?.meta.name }, 'Torrent file removed');
        void this.removeTorrent(hash);
      },
    });
  }

  runPortCheck(): Promise<void> {
    return this.portCheck.run(this.connection.externalIp, this.connection.port);
  }

  createConnectionContext(): ConnectionContext {
    return createConnectionContext(this);
  }

  announceForTorrent(infoHash: string, event: AnnounceEvent): Promise<void> {
    return announceForTorrent(this, infoHash, event);
  }

  rebalanceActiveTorrents(): void {
    rebalanceActiveTorrents(this);
  }

  addTorrent(filePath: string): boolean {
    return addTorrent(this, filePath);
  }

  async removeTorrent(infoHash: string, deleteFile = false, reason?: string): Promise<void> {
    return removeTorrent(this, infoHash, deleteFile, reason);
  }

  getConfig(): AppConfig {
    return { ...this.config };
  }

  async updateConfig(updates: Partial<AppConfig>): Promise<AppConfig> {
    return updateConfig(this, updates);
  }

  getStatus(): SeedrStatus {
    if (this.demoMode) return getDemoStatus();
    return buildStatus(this, { startTime: this.startTime, portCheck: this.portCheck.status });
  }

  getTorrentList(): TorrentListItem[] {
    if (this.demoMode) return getDemoTorrentList();
    return buildTorrentList(this);
  }

  setTorrentRatioTarget(infoHash: string, target: number | null): boolean {
    return setTorrentRatioTarget(this, infoHash, target);
  }

  setTorrentSeedTime(infoHash: string, hours: number | null): boolean {
    return setTorrentSeedTime(this, infoHash, hours);
  }

  setTorrentPrivacy(infoHash: string, override: PrivacyOverride | null): boolean {
    return setTorrentPrivacy(this, infoHash, override);
  }

  async forceAnnounce(infoHash: string): Promise<boolean> {
    if (!this.running) return false;
    const torrent = this.torrents.get(infoHash);
    if (!torrent || !torrent.active) return false;

    const event: AnnounceEvent = torrent.lastEvent === '' || torrent.lastEvent === 'stopped' ? 'started' : '';
    await this.announceForTorrent(infoHash, event);
    return true;
  }

  isRunning(): boolean {
    return this.running;
  }

  getClientFiles(): string[] {
    return listClientFiles();
  }
}
