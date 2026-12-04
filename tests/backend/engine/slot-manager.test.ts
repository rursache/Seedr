import { describe, expect, it, vi } from 'vitest';
import {
  deactivateTorrent,
  activateTorrentsOwingSeedTime,
  releaseFinishedTorrents,
  getSlotOccupyingTorrents,
  rebalanceActiveTorrents,
  rotateTorrents,
} from '@src/engine/slot-manager.js';
import type { AppConfig, TorrentRuntimeState } from '@src/types/index.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

function setup(config: Partial<AppConfig> = {}) {
  const ctx = createTestManager({ minLeechers: 1, minSeeders: 1, seedRotationInterval: 15, ...config });
  ctx.running = true;
  ctx.announceForTorrent = vi.fn(async () => {});

  const add = (id: string, overrides: Partial<TorrentRuntimeState> = {}, activatedAt?: number) => {
    const torrent = makeManagedTorrent(id, { lastEvent: 'started', ...overrides });
    const hash = torrent.seedState.infoHash;
    ctx.torrents.set(hash, torrent);
    if (activatedAt !== undefined) ctx.activatedAt.set(hash, activatedAt);
    return { torrent, hash };
  };

  return { ctx, add };
}

const activeHashes = (ctx: any) => getSlotOccupyingTorrents(ctx).map(([hash]) => hash);

describe('rotateTorrents', () => {
  it('swaps the longest running torrent for the first eligible queued one', () => {
    const { ctx, add } = setup({ simultaneousSeed: 2 });
    const newer = add('a', {}, 2000);
    const older = add('b', {}, 1000);
    const completed = add('c', { active: false, completed: true });
    const noLeechers = add('d', { active: false, seeders: 5, leechers: 0 });
    const eligible = add('e', { active: false });

    rotateTorrents(ctx);

    expect(older.torrent.active).toBe(false);
    expect(newer.torrent.active).toBe(true);
    expect(eligible.torrent.active).toBe(true);
    expect(completed.torrent.active).toBe(false);
    expect(noLeechers.torrent.active).toBe(false);
    expect(ctx.announceForTorrent).toHaveBeenCalledWith(older.hash, 'stopped');
    expect(ctx.scheduler.remove).toHaveBeenCalledWith(older.hash);
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(eligible.hash, 0);
    expect(ctx.activatedAt.has(older.hash)).toBe(false);
    expect(ctx.activatedAt.has(eligible.hash)).toBe(true);
  });

  it('treats queued torrents that never saw peers as eligible to rotate in', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1 });
    const current = add('a', {}, 1000);
    const fresh = add('b', { active: false, seeders: 0, leechers: 0 });

    rotateTorrents(ctx);

    expect(current.torrent.active).toBe(false);
    expect(fresh.torrent.active).toBe(true);
  });

  it('keeps the current torrents when no queued torrent is eligible', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1 });
    const current = add('a', {}, 1000);
    const queued = add('b', { active: false, seeders: 5, leechers: 0 });

    rotateTorrents(ctx);

    expect(current.torrent.active).toBe(true);
    expect(queued.torrent.active).toBe(false);
    expect(ctx.announceForTorrent).not.toHaveBeenCalled();
  });

  it('never rotates a completed torrent out in place of one that holds a slot', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1 });
    add('a', { completed: true }, 1000);
    const seeding = add('b', {}, 2000);
    const queued = add('c', { active: false });

    rotateTorrents(ctx);

    expect(activeHashes(ctx)).toEqual([queued.hash]);
    expect(seeding.torrent.active).toBe(false);
  });

  it.each([
    ['slots are unlimited', { simultaneousSeed: -1 }, true],
    ['the engine is stopped', { simultaneousSeed: 1 }, false],
  ])('does nothing when %s', (_label, config, running) => {
    const { ctx, add } = setup(config);
    ctx.running = running;
    const current = add('a', {}, 1000);
    const queued = add('b', { active: false });

    rotateTorrents(ctx);

    expect(current.torrent.active).toBe(true);
    expect(queued.torrent.active).toBe(false);
  });
});

describe('deactivateTorrent', () => {
  it('announces stopped for a torrent that was seeding', () => {
    const { ctx, add } = setup();
    const { torrent, hash } = add('a', {}, 1000);

    deactivateTorrent(ctx, hash);

    expect(torrent.active).toBe(false);
    expect(ctx.bandwidth.updateTorrent).toHaveBeenCalledWith(hash, { active: false, eligible: false });
    expect(ctx.scheduler.remove).toHaveBeenCalledWith(hash);
    expect(ctx.announceForTorrent).toHaveBeenCalledWith(hash, 'stopped');
  });

  it.each([
    ['never reached the tracker', { seeding: false }],
    ['already sent stopped', { lastEvent: 'stopped' as const }],
  ])('skips the stopped announce for a torrent that %s', (_label, overrides) => {
    const { ctx, add } = setup();
    const { torrent, hash } = add('a', overrides);

    deactivateTorrent(ctx, hash);

    expect(torrent.active).toBe(false);
    expect(ctx.scheduler.remove).toHaveBeenCalledWith(hash);
    expect(ctx.announceForTorrent).not.toHaveBeenCalled();
  });

  it('only flips the flag while the engine is stopped', () => {
    const { ctx, add } = setup();
    ctx.running = false;
    const { torrent, hash } = add('a', {}, 1000);

    deactivateTorrent(ctx, hash);

    expect(torrent.active).toBe(false);
    expect(ctx.activatedAt.has(hash)).toBe(false);
    expect(ctx.bandwidth.updateTorrent).not.toHaveBeenCalled();
    expect(ctx.announceForTorrent).not.toHaveBeenCalled();
  });
});

describe('releaseFinishedTorrents', () => {
  const HOUR = 60 * 60 * 1000;

  it('stops announcing finished torrents that sit above the slot limit, oldest goal first', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1 });
    const seeding = add('a');
    const older = add('b', { completed: true });
    older.torrent.seedState.goalReachedAt = 1000;
    const newer = add('c', { completed: true });
    newer.torrent.seedState.goalReachedAt = 2000;
    add('d', { active: false });

    releaseFinishedTorrents(ctx);

    expect(seeding.torrent.active).toBe(true);
    expect(older.torrent.active).toBe(false);
    expect(newer.torrent.active).toBe(false);
    expect(ctx.announceForTorrent).not.toHaveBeenCalledWith(seeding.hash, 'stopped');
  });

  it('keeps a completed torrent announcing while it still owes minimum seed time', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1, minSeedTime: 72 });
    add('a');
    const owing = add('b', { completed: true });
    owing.torrent.seedState.seedTime = 10 * HOUR;

    releaseFinishedTorrents(ctx);

    expect(owing.torrent.active).toBe(true);
  });

  it('leaves a finished torrent active when it fits within the limit', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1 });
    const done = add('a', { completed: true });

    releaseFinishedTorrents(ctx);

    expect(done.torrent.active).toBe(true);
    expect(ctx.announceForTorrent).not.toHaveBeenCalled();
  });
});

describe('activateTorrentsOwingSeedTime', () => {
  it('brings back completed torrents that have not seeded long enough, outside the slot limit', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1, minSeedTime: 1 });
    add('a');
    const owing = add('b', { active: false, completed: true });
    const served = add('c', { active: false, completed: true });
    served.torrent.seedState.seedTime = 60 * 60 * 1000;

    activateTorrentsOwingSeedTime(ctx);

    expect(owing.torrent.active).toBe(true);
    expect(served.torrent.active).toBe(false);
  });
});

describe('rebalanceActiveTorrents', () => {
  it('deactivates the torrents beyond a lowered limit and keeps the earliest ones', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1 });
    const first = add('a');
    const second = add('b');
    const third = add('c', { seeding: false });

    rebalanceActiveTorrents(ctx);

    expect(activeHashes(ctx)).toEqual([first.hash]);
    expect(ctx.announceForTorrent).toHaveBeenCalledTimes(1);
    expect(ctx.announceForTorrent).toHaveBeenCalledWith(second.hash, 'stopped');
    expect(third.torrent.active).toBe(false);
  });

  it('fills free slots from the queue in order when the limit is raised', () => {
    const { ctx, add } = setup({ simultaneousSeed: 2 });
    const current = add('a');
    const next = add('b', { active: false });
    const later = add('c', { active: false });

    rebalanceActiveTorrents(ctx);

    expect(activeHashes(ctx)).toEqual([current.hash, next.hash]);
    expect(later.torrent.active).toBe(false);
  });

  it('activates every queued torrent when slots become unlimited', () => {
    const { ctx, add } = setup({ simultaneousSeed: -1 });
    add('a');
    add('b', { active: false });
    add('c', { active: false });
    const done = add('d', { active: false, completed: true });

    rebalanceActiveTorrents(ctx);

    expect(activeHashes(ctx)).toHaveLength(3);
    expect(done.torrent.active).toBe(false);
  });
});
