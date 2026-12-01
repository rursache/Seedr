import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BandwidthDispatcher } from '@src/bandwidth/bandwidth-dispatcher.js';

describe('BandwidthDispatcher allocation floor', () => {
  let dispatcher: BandwidthDispatcher;

  beforeEach(() => {
    dispatcher = new BandwidthDispatcher(100, 500);
  });

  afterEach(() => {
    dispatcher.stop();
  });

  describe('10% floor allocation', () => {
    it('should guarantee minimum bandwidth even with extreme weight difference', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 100, active: true, eligible: true });
      dispatcher.registerTorrent({ infoHash: 'bbb', seeders: 100, leechers: 1, active: true, eligible: true });

      const allocations = dispatcher.getAllocations();
      const allocA = allocations.find((a) => a.infoHash === 'aaa')!;
      const allocB = allocations.find((a) => a.infoHash === 'bbb')!;

      const totalBandwidth = allocA.bytesPerSecond + allocB.bytesPerSecond;
      expect(allocB.bytesPerSecond).toBeGreaterThan(0);
      expect(allocB.bytesPerSecond / totalBandwidth).toBeGreaterThanOrEqual(0.04);
    });

    it('should sum allocations to approximately the global rate', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 5, leechers: 20, active: true, eligible: true });
      dispatcher.registerTorrent({ infoHash: 'bbb', seeders: 10, leechers: 5, active: true, eligible: true });
      dispatcher.registerTorrent({ infoHash: 'ccc', seeders: 1, leechers: 50, active: true, eligible: true });

      const allocations = dispatcher.getAllocations();
      const totalAllocated = allocations.reduce((sum, a) => sum + a.bytesPerSecond, 0);
      const expectedTotal = dispatcher.getGlobalRate() * 1024;

      expect(totalAllocated).toBeCloseTo(expectedTotal, -1);
    });

    it('should give each torrent at least the floor amount', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 0, leechers: 1000, active: true, eligible: true });
      dispatcher.registerTorrent({ infoHash: 'bbb', seeders: 1000, leechers: 1, active: true, eligible: true });
      dispatcher.registerTorrent({ infoHash: 'ccc', seeders: 500, leechers: 2, active: true, eligible: true });

      const allocations = dispatcher.getAllocations();
      const totalBytes = dispatcher.getGlobalRate() * 1024;
      const equalShare = totalBytes / 3;
      const floor = equalShare * 0.1;

      for (const alloc of allocations) {
        expect(alloc.bytesPerSecond).toBeGreaterThanOrEqual(floor * 0.99);
      }
    });
  });
});
