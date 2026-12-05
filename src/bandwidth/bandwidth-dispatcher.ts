import { EventEmitter } from 'node:events';
import { createLogger } from '../shared/logger.js';
import {
  applyJitter,
  computeAllocations,
  isReceivingBandwidth,
  type BandwidthAllocation,
  type TorrentBandwidthInfo,
} from './allocation.js';
import { UploadLedger } from './upload-ledger.js';
import { SpeedModel } from './speed-model.js';

export type { BandwidthAllocation, TorrentBandwidthInfo };

const logger = createLogger('bandwidth');

const TICK_INTERVAL = 1000;
const DRIFT_INTERVAL = 3 * 60 * 1000;

export class BandwidthDispatcher extends EventEmitter {
  private speed: SpeedModel;
  private ledger = new UploadLedger();
  private torrents = new Map<string, TorrentBandwidthInfo>();
  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private driftInterval: ReturnType<typeof setInterval> | null = null;
  private lastTickBytes = 0;
  private lastTickPerTorrent = new Map<string, number>();

  constructor(minRate: number, maxRate: number) {
    super();
    this.speed = new SpeedModel(minRate, maxRate);
    this.refreshGlobalSpeed();
  }

  updateRates(minRate: number, maxRate: number): void {
    this.speed.setBounds(minRate, maxRate);
    this.refreshGlobalSpeed();
  }

  private refreshGlobalSpeed(): void {
    const rate = this.speed.pick();
    logger.debug({ rateKBs: rate.toFixed(1) }, 'Global speed refreshed');
    this.emit('speed:updated', rate);
  }

  private driftGlobalSpeed(): void {
    const rate = this.speed.drift();
    if (rate === null) return;
    logger.debug({ rateKBs: rate.toFixed(1) }, 'Global speed drifted');
    this.emit('speed:updated', rate);
  }

  private tick(): void {
    let tickTotal = 0;
    this.lastTickPerTorrent.clear();

    for (const alloc of this.getAllocations()) {
      const bytes = applyJitter(alloc.bytesPerSecond);
      tickTotal += bytes;
      this.lastTickPerTorrent.set(alloc.id, bytes);
      this.ledger.add(alloc.id, bytes);
    }

    this.lastTickBytes = tickTotal;
    this.emit('upload:accumulated', this.ledger.snapshot());
  }

  registerTorrent(info: TorrentBandwidthInfo): void {
    this.torrents.set(info.id, info);
    this.ledger.track(info.id);
  }

  updateTorrent(id: string, update: Partial<TorrentBandwidthInfo>): void {
    const existing = this.torrents.get(id);
    if (existing) {
      Object.assign(existing, update);
    }
  }

  removeTorrent(id: string): void {
    this.torrents.delete(id);
    this.ledger.forget(id);
  }

  consumeAccumulated(id: string): number {
    return this.ledger.consume(id);
  }

  getAccumulated(id: string): number {
    return this.ledger.get(id);
  }

  restoreAccumulated(id: string, bytes: number): void {
    this.ledger.restore(id, bytes);
  }

  getGlobalRate(): number {
    const hasEligible = [...this.torrents.values()].some(isReceivingBandwidth);
    return hasEligible ? this.speed.current : 0;
  }

  getActualRate(): number {
    return this.lastTickBytes;
  }

  getActualTorrentRate(id: string): number {
    return this.lastTickPerTorrent.get(id) || 0;
  }

  getAllocations(): BandwidthAllocation[] {
    return computeAllocations(this.torrents.values(), this.speed.current);
  }

  start(): void {
    if (this.tickInterval) return;

    this.refreshGlobalSpeed();
    this.tickInterval = setInterval(() => this.tick(), TICK_INTERVAL);
    this.driftInterval = setInterval(() => this.driftGlobalSpeed(), DRIFT_INTERVAL);

    logger.info('Bandwidth dispatcher started');
  }

  stop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    if (this.driftInterval) {
      clearInterval(this.driftInterval);
      this.driftInterval = null;
    }
    logger.info('Bandwidth dispatcher stopped');
  }
}
