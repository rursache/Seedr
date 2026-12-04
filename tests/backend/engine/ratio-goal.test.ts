import { describe, it, expect } from 'vitest';
import type { AppConfig } from '@src/types/index.js';
import { getSlotOccupyingTorrents } from '@src/engine/slot-manager.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const createManager = (overrides: Partial<AppConfig> = {}) =>
  createTestManager(
    { port: 0, seedRotationInterval: -1, minLeechers: 0, minSeeders: 0, ...overrides },
    { port: 51413 }
  );

function torrentAtRatio(id: string, ratio: number, ratioRoll = 0.5) {
  const base = makeManagedTorrent(id);
  return makeManagedTorrent(id, {
    seedState: { ...base.seedState, uploaded: ratio * base.meta.totalSize, ratioRoll },
  });
}

describe('setTorrentRatioTarget', () => {
  it('completes a torrent whose override is already reached and frees its slot', () => {
    const manager = createManager({ simultaneousSeed: 1, minRatioTarget: 2, maxRatioTarget: 3 });
    const current = torrentAtRatio('a', 1.5);
    const queued = makeManagedTorrent('b', { active: false });
    manager.torrents.set(current.seedState.infoHash, current);
    manager.torrents.set(queued.seedState.infoHash, queued);

    expect(manager.setTorrentRatioTarget(current.seedState.infoHash, 1.2)).toBe(true);

    expect(current.completed).toBe(true);
    expect(current.seedState.ratioTargetOverride).toBe(1.2);
    expect(manager.state.torrents[current.seedState.infoHash]).toBe(current.seedState);
    expect(getSlotOccupyingTorrents(manager)).toEqual([[queued.seedState.infoHash, queued]]);
  });

  it('resumes a completed torrent when its override is raised or set to unlimited', () => {
    const manager = createManager({ minRatioTarget: 1, maxRatioTarget: 1 });
    const torrent = torrentAtRatio('a', 1.5);
    torrent.completed = true;
    manager.torrents.set(torrent.seedState.infoHash, torrent);

    manager.setTorrentRatioTarget(torrent.seedState.infoHash, 4);
    expect(torrent.completed).toBe(false);

    torrent.completed = true;
    manager.setTorrentRatioTarget(torrent.seedState.infoHash, -1);
    expect(torrent.completed).toBe(false);
  });

  it('goes back to the goal picked from the range when the override is cleared', () => {
    const manager = createManager({ minRatioTarget: 1, maxRatioTarget: 3 });
    const torrent = torrentAtRatio('a', 2.5, 0.5);
    manager.torrents.set(torrent.seedState.infoHash, torrent);

    manager.setTorrentRatioTarget(torrent.seedState.infoHash, 5);
    expect(torrent.completed).toBe(false);

    manager.setTorrentRatioTarget(torrent.seedState.infoHash, null);
    expect(torrent.seedState.ratioTargetOverride).toBeUndefined();
    expect(torrent.completed).toBe(true);
  });

  it('keeps an override when the settings range changes', async () => {
    const manager = createManager({ minRatioTarget: 1, maxRatioTarget: 1 });
    const torrent = torrentAtRatio('a', 1.5);
    manager.torrents.set(torrent.seedState.infoHash, torrent);
    manager.setTorrentRatioTarget(torrent.seedState.infoHash, 2);

    await manager.updateConfig({ minRatioTarget: 1.1, maxRatioTarget: 1.2 });

    expect(torrent.completed).toBe(false);
    expect(torrent.seedState.ratioTargetOverride).toBe(2);
  });

  it('rejects an invalid target and reports an unknown torrent', () => {
    const manager = createManager();
    const torrent = torrentAtRatio('a', 1);
    manager.torrents.set(torrent.seedState.infoHash, torrent);

    expect(() => manager.setTorrentRatioTarget(torrent.seedState.infoHash, 0)).toThrow();
    expect(torrent.seedState.ratioTargetOverride).toBeUndefined();
    expect(manager.setTorrentRatioTarget('f'.repeat(40), 2)).toBe(false);
  });
});
