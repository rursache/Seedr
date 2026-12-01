import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BandwidthDispatcher } from '@src/bandwidth/bandwidth-dispatcher.js';

describe('BandwidthDispatcher', () => {
  let dispatcher: BandwidthDispatcher;

  beforeEach(() => {
    dispatcher = new BandwidthDispatcher(100, 500);
  });

  afterEach(() => {
    dispatcher.stop();
  });

  it('should initialize with a speed in the configured range', () => {
    expect(dispatcher.getGlobalRate()).toBe(0);

    dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });
    const rate = dispatcher.getGlobalRate();
    expect(rate).toBeGreaterThanOrEqual(100);
    expect(rate).toBeLessThanOrEqual(500);
  });

  it('should compute correct weights based on peer ratio', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: true,
      eligible: true,
    });
    dispatcher.registerTorrent({
      infoHash: 'bbb',
      seeders: 50,
      leechers: 2,
      active: true,
      eligible: true,
    });

    const allocations = dispatcher.getAllocations();
    expect(allocations).toHaveLength(2);

    const allocA = allocations.find((a) => a.infoHash === 'aaa')!;
    const allocB = allocations.find((a) => a.infoHash === 'bbb')!;
    expect(allocA.bytesPerSecond).toBeGreaterThan(allocB.bytesPerSecond);
  });

  it('should not allocate to ineligible torrents', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: true,
      eligible: true,
    });
    dispatcher.registerTorrent({
      infoHash: 'bbb',
      seeders: 5,
      leechers: 0,
      active: true,
      eligible: false,
    });

    const allocations = dispatcher.getAllocations();
    const allocB = allocations.find((a) => a.infoHash === 'bbb');
    expect(allocB).toBeUndefined();
  });

  it('should not allocate to inactive torrents', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: false,
      eligible: true,
    });

    const allocations = dispatcher.getAllocations();
    expect(allocations).toHaveLength(0);
  });

  it('should accumulate and consume bytes', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: true,
      eligible: true,
    });

    dispatcher.start();

    return new Promise<void>((resolve) => {
      setTimeout(() => {
        const bytes = dispatcher.consumeAccumulated('aaa');
        expect(bytes).toBeGreaterThan(0);

        const bytesAfter = dispatcher.consumeAccumulated('aaa');
        expect(bytesAfter).toBe(0);

        resolve();
      }, 2500);
    });
  });

  it('should handle rate updates', () => {
    dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });
    dispatcher.updateRates(10, 20);
    const rate = dispatcher.getGlobalRate();
    expect(rate).toBeGreaterThanOrEqual(10);
    expect(rate).toBeLessThanOrEqual(20);
  });

  it('should remove torrents', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: true,
      eligible: true,
    });

    dispatcher.removeTorrent('aaa');
    const allocations = dispatcher.getAllocations();
    expect(allocations).toHaveLength(0);
  });

  it('should return 0 global rate when no eligible torrents', () => {
    expect(dispatcher.getGlobalRate()).toBe(0);

    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: true,
      eligible: false,
    });
    expect(dispatcher.getGlobalRate()).toBe(0);
  });

  it('should return non-zero global rate when eligible torrent exists', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 0,
      leechers: 5,
      active: true,
      eligible: true,
    });
    expect(dispatcher.getGlobalRate()).toBeGreaterThan(0);
  });

  it('should give zero weight to torrents with zero leechers', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: true,
      eligible: true,
    });
    dispatcher.registerTorrent({
      infoHash: 'bbb',
      seeders: 10,
      leechers: 0,
      active: true,
      eligible: true,
    });

    const allocations = dispatcher.getAllocations();
    const allocA = allocations.find((a) => a.infoHash === 'aaa')!;
    expect(allocA.bytesPerSecond).toBeGreaterThan(0);
  });

  it('should handle equal distribution when all weights are 0', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 10,
      leechers: 0,
      active: true,
      eligible: true,
    });
    dispatcher.registerTorrent({
      infoHash: 'bbb',
      seeders: 20,
      leechers: 0,
      active: true,
      eligible: true,
    });

    const allocations = dispatcher.getAllocations();
    expect(allocations).toHaveLength(2);
    expect(allocations[0]!.bytesPerSecond).toBeCloseTo(allocations[1]!.bytesPerSecond, -1);
  });

  it('should return 0 bytes for consuming unregistered torrent', () => {
    expect(dispatcher.consumeAccumulated('nonexistent')).toBe(0);
  });

  it('should handle updateTorrent on non-existent torrent gracefully', () => {
    expect(() => {
      dispatcher.updateTorrent('nonexistent', { eligible: true });
    }).not.toThrow();
  });

  it('should return 0 actual rate before any ticks', () => {
    expect(dispatcher.getActualRate()).toBe(0);
  });

  it('should track actual throughput after ticks', () => {
    dispatcher.registerTorrent({
      infoHash: 'aaa',
      seeders: 5,
      leechers: 10,
      active: true,
      eligible: true,
    });

    dispatcher.start();

    return new Promise<void>((resolve) => {
      setTimeout(() => {
        const rate = dispatcher.getActualRate();
        expect(rate).toBeGreaterThan(0);
        resolve();
      }, 1500);
    });
  });

  describe('driftGlobalSpeed', () => {
    it('should keep rate within min/max bounds after many drifts', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      for (let i = 0; i < 100; i++) {
        dispatcher.updateRates(100, 500);
        const rate = dispatcher.getGlobalRate();
        expect(rate).toBeGreaterThanOrEqual(100);
        expect(rate).toBeLessThanOrEqual(500);
      }
    });

    it('should return minRate when min equals max', () => {
      const fixedDispatcher = new BandwidthDispatcher(300, 300);
      fixedDispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });
      expect(fixedDispatcher.getGlobalRate()).toBe(300);
      fixedDispatcher.updateRates(300, 300);
      expect(fixedDispatcher.getGlobalRate()).toBe(300);
      fixedDispatcher.stop();
    });
  });

  describe('getActualTorrentRate', () => {
    it('should return 0 for unknown torrent', () => {
      expect(dispatcher.getActualTorrentRate('nonexistent')).toBe(0);
    });

    it('should return 0 before any ticks', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });
      expect(dispatcher.getActualTorrentRate('aaa')).toBe(0);
    });

    it('should return per-torrent throughput after ticks', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });
      dispatcher.registerTorrent({ infoHash: 'bbb', seeders: 1, leechers: 10, active: true, eligible: true });
      dispatcher.start();

      return new Promise<void>((resolve) => {
        setTimeout(() => {
          const rateA = dispatcher.getActualTorrentRate('aaa');
          const rateB = dispatcher.getActualTorrentRate('bbb');
          expect(rateA).toBeGreaterThan(0);
          expect(rateB).toBeGreaterThan(0);
          const total = dispatcher.getActualRate();
          expect(rateA + rateB).toBeCloseTo(total, -2);
          resolve();
        }, 1500);
      });
    });
  });
});
