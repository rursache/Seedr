import type {
  AppConfig,
  SeedState,
  TorrentRuntimeState,
  AnnounceEvent,
  ClientProfile,
  EmulatorState,
} from '../types/index.js';
import type { BandwidthDispatcher } from '../bandwidth/bandwidth-dispatcher.js';
import type { Scheduler } from '../announce/scheduler.js';
import type { ConnectionHandler } from '../network/connection-handler.js';
import type { ConnectionContext } from '../network/handshake.js';

export interface SeedContext {
  config: AppConfig;
  state: SeedState;
  profile: ClientProfile;
  bandwidth: BandwidthDispatcher;
  scheduler: Scheduler;
  connection: ConnectionHandler;
  torrents: Map<string, TorrentRuntimeState>;
  emulatorStates: Map<string, EmulatorState>;
  announceLocks: Map<string, Promise<void>>;
  activatedAt: Map<string, number>;
  running: boolean;

  announceForTorrent(infoHash: string, event: AnnounceEvent): Promise<void>;
  removeTorrent(infoHash: string, deleteFile?: boolean, reason?: string): Promise<void>;
  createConnectionContext(): ConnectionContext;
  runPortCheck(): Promise<void>;
  startRotationTimer(): void;
  rebalanceActiveTorrents(): void;
  emit(event: string, ...args: unknown[]): boolean;
}
