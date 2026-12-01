import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { BandwidthDispatcher } from '@src/bandwidth/bandwidth-dispatcher.js';

describe('BandwidthDispatcher upload accounting', () => {
  let dispatcher: BandwidthDispatcher;

  beforeEach(() => {
    dispatcher = new BandwidthDispatcher(100, 500);
  });

  afterEach(() => {
    dispatcher.stop();
  });

  describe('restoreAccumulated', () => {
    it('should restore bytes back to accumulator', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 32768);
      expect(dispatcher.getAccumulated('aaa')).toBe(32768);

      const consumed = dispatcher.consumeAccumulated('aaa');
      expect(consumed).toBe(32768);
      expect(dispatcher.getAccumulated('aaa')).toBe(0);

      dispatcher.restoreAccumulated('aaa', 3000);
      expect(dispatcher.getAccumulated('aaa')).toBe(3000);
    });

    it('should add to existing accumulated bytes', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 1000);
      dispatcher.restoreAccumulated('aaa', 2000);
      expect(dispatcher.getAccumulated('aaa')).toBe(3000);
    });

    it('should no-op on zero bytes', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 1000);
      dispatcher.restoreAccumulated('aaa', 0);
      expect(dispatcher.getAccumulated('aaa')).toBe(1000);
    });

    it('should no-op on negative bytes', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 1000);
      dispatcher.restoreAccumulated('aaa', -500);
      expect(dispatcher.getAccumulated('aaa')).toBe(1000);
    });
  });

  describe('chunk alignment (16 KB rounding)', () => {
    it('should round consumed bytes down to 16 KB boundary', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 50000);
      const consumed = dispatcher.consumeAccumulated('aaa');
      expect(consumed).toBe(49152);
    });

    it('should keep remainder in accumulator', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 50000);
      dispatcher.consumeAccumulated('aaa');
      expect(dispatcher.getAccumulated('aaa')).toBe(848);
    });

    it('should return 0 when accumulated bytes < one chunk', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 10000);
      const consumed = dispatcher.consumeAccumulated('aaa');
      expect(consumed).toBe(0);
      expect(dispatcher.getAccumulated('aaa')).toBe(10000);
    });

    it('should carry remainder across multiple consumes', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 20000);
      expect(dispatcher.consumeAccumulated('aaa')).toBe(16384);
      expect(dispatcher.getAccumulated('aaa')).toBe(3616);

      dispatcher.restoreAccumulated('aaa', 13000);
      expect(dispatcher.consumeAccumulated('aaa')).toBe(16384);
      expect(dispatcher.getAccumulated('aaa')).toBe(232);
    });

    it('should return exact amount when already chunk-aligned', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 16384 * 5);
      const consumed = dispatcher.consumeAccumulated('aaa');
      expect(consumed).toBe(16384 * 5);
      expect(dispatcher.getAccumulated('aaa')).toBe(0);
    });

    it('should work correctly with restoreAccumulated after rounded consume', () => {
      dispatcher.registerTorrent({ infoHash: 'aaa', seeders: 1, leechers: 5, active: true, eligible: true });

      dispatcher.restoreAccumulated('aaa', 40000);
      const consumed = dispatcher.consumeAccumulated('aaa');
      expect(consumed).toBe(32768);

      dispatcher.restoreAccumulated('aaa', consumed);
      expect(dispatcher.getAccumulated('aaa')).toBe(40000);
    });
  });
});
