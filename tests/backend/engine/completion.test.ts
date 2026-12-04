import { describe, it, expect, vi } from 'vitest';
import type { AppConfig, TorrentRuntimeState } from '@src/types/index.js';
import { completeTorrent, refreshCompletion, setCompleted } from '@src/engine/completion.js';
import { resetForSession } from '@src/engine/session.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const HOUR = 60 * 60 * 1000;

function setup(config: Partial<AppConfig> = {}) {
  const ctx = createTestManager(config);
  ctx.running = true;
  ctx.announceForTorrent = vi.fn(async () => {});
  const events: Array<[string, unknown]> = [];
  ctx.on('torrent:completed', (data: unknown) => events.push(['torrent:completed', data]));
  const add = (id: string, overrides: Partial<TorrentRuntimeState> = {}) => {
    const torrent = makeManagedTorrent(id, { lastEvent: 'started', seeding: true, ...overrides });
    ctx.torrents.set(torrent.seedState.infoHash, torrent);
    return { torrent, hash: torrent.seedState.infoHash };
  };
  return { ctx, events, add };
}

describe('setCompleted', () => {
  it('stamps the goal time once and keeps it on later calls', () => {
    const { ctx, add } = setup();
    const { torrent, hash } = add('a');

    expect(setCompleted(ctx, hash, true, 1000)).toBe(true);
    expect(setCompleted(ctx, hash, true, 5000)).toBe(false);

    expect(torrent.seedState.goalReachedAt).toBe(1000);
  });

  it('waits for the minimum seed time before stamping the goal', () => {
    const { ctx, add } = setup({ minSeedTime: 2 });
    const { torrent, hash } = add('a');

    setCompleted(ctx, hash, true, 1000);
    expect(torrent.seedState.goalReachedAt).toBeUndefined();

    torrent.seedState.seedTime = 2 * HOUR;
    refreshCompletion(ctx, hash, 9000);
    expect(torrent.seedState.goalReachedAt).toBe(9000);
  });

  it('forgets the goal time when the torrent is no longer complete', () => {
    const { ctx, add } = setup();
    const { torrent, hash } = add('a');
    setCompleted(ctx, hash, true, 1000);

    setCompleted(ctx, hash, false);

    expect(torrent.completed).toBe(false);
    expect(torrent.seedState.goalReachedAt).toBeUndefined();
  });
});

describe('refreshCompletion', () => {
  it('completes on seed time alone when the torrent has no ratio goal', () => {
    const { ctx, events, add } = setup({ minSeedTime: 48, maxSeedTime: 48 });
    const { torrent, hash } = add('a');
    torrent.seedState.seedTime = 48 * HOUR;

    refreshCompletion(ctx, hash, 1000);

    expect(torrent.completed).toBe(true);
    expect(torrent.seedState.goalReachedAt).toBe(1000);
    expect(events).toEqual([
      ['torrent:completed', { infoHash: hash, name: 'torrent-a', reason: 'Seed time reached' }],
    ]);
  });

  it('keeps uploading past its seed time until a ratio goal is also reached', () => {
    const { ctx, add } = setup({ minRatioTarget: 5, maxRatioTarget: 5, minSeedTime: 48, maxSeedTime: 48 });
    const { torrent, hash } = add('a');
    torrent.seedState.seedTime = 100 * HOUR;

    refreshCompletion(ctx, hash);

    expect(torrent.completed).toBe(false);
  });

  it('leaves a torrent alone while neither goal is reached', () => {
    const { ctx, add } = setup({ minRatioTarget: 5, maxRatioTarget: 5, maxSeedTime: 48 });
    const { torrent, hash } = add('a');
    torrent.seedState.seedTime = 47 * HOUR;

    refreshCompletion(ctx, hash);

    expect(torrent.completed).toBe(false);
  });
});

describe('completeTorrent', () => {
  it('stops uploading but keeps announcing until the minimum seed time, handing its slot over', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1, minSeedTime: 72 });
    const { torrent, hash } = add('a');
    const queued = add('b', { active: false, seeding: false });

    completeTorrent(ctx, hash, 'ratio');

    expect(torrent.active).toBe(true);
    expect(queued.torrent.active).toBe(true);
    expect(ctx.bandwidth.updateTorrent).toHaveBeenCalledWith(hash, { eligible: false });
    expect(ctx.announceForTorrent).not.toHaveBeenCalledWith(hash, 'stopped');
  });

  it('hands its slot over and stops right away when no seed time is owed', () => {
    const { ctx, add } = setup({ simultaneousSeed: 1 });
    const { torrent, hash } = add('a');
    const queued = add('b', { active: false, seeding: false });

    completeTorrent(ctx, hash, 'ratio');

    expect(torrent.active).toBe(false);
    expect(queued.torrent.active).toBe(true);
    expect(ctx.announceForTorrent).toHaveBeenCalledWith(hash, 'stopped');
  });
});

describe('completion across sessions and config changes', () => {
  it('keeps the persisted goal time when a new session starts', () => {
    const { ctx, add } = setup({ minRatioTarget: 1, maxRatioTarget: 1 });
    const { torrent } = add('a');
    torrent.seedState.uploaded = 1000;
    torrent.seedState.goalReachedAt = 1234;

    resetForSession(ctx);

    expect(torrent.completed).toBe(true);
    expect(torrent.seedState.goalReachedAt).toBe(1234);
  });

  it('un-completes the torrent and clears its goal time when the ratio target is raised', async () => {
    const { ctx, add } = setup({ minRatioTarget: 1, maxRatioTarget: 1 });
    const { torrent } = add('a', { completed: true });
    torrent.seedState.uploaded = 1000;
    torrent.seedState.goalReachedAt = 1234;

    await ctx.updateConfig({ minRatioTarget: 2, maxRatioTarget: 2 });

    expect(torrent.completed).toBe(false);
    expect(torrent.seedState.goalReachedAt).toBeUndefined();
  });

  it('stops seeding a torrent as soon as its tracker is blacklisted in Settings', async () => {
    const { ctx, add } = setup({ simultaneousSeed: -1 });
    const { torrent } = add('a');

    await ctx.updateConfig({ publicTrackers: ['tracker.example.com'] });

    expect(torrent).toMatchObject({ completed: true, active: false });
    expect(torrent.seedState.goalReachedAt).toBeDefined();
  });

  it('starts seeding public torrents when the Settings switch allows them', async () => {
    const { ctx, add } = setup({ simultaneousSeed: -1 });
    const { torrent, hash } = add('a', { active: false });
    torrent.meta.isPrivate = false;
    await ctx.updateConfig({ seedPublicTorrents: false });
    expect(torrent).toMatchObject({ completed: true, active: false });

    await ctx.updateConfig({ seedPublicTorrents: true });

    expect(ctx.torrents.get(hash)).toMatchObject({ completed: false, active: true });
  });

  it('rejects a min seed time above the max before changing anything', async () => {
    const { ctx } = setup();

    await expect(ctx.updateConfig({ minSeedTime: 10, maxSeedTime: 5 })).rejects.toThrow('Min seed time');

    expect(ctx.config.minSeedTime).toBe(-1);
  });
});
