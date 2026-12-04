import { describe, it, expect, vi } from 'vitest';
import { tickSeedGoals } from '@src/engine/goal-tick.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const HOUR = 60 * 60 * 1000;

describe('tickSeedGoals', () => {
  it('releases a ratio-complete torrent once it has seeded for the minimum time', () => {
    const ctx = createTestManager({ simultaneousSeed: 1, minRatioTarget: 1, maxRatioTarget: 1, minSeedTime: 72 });
    ctx.running = true;
    ctx.announceForTorrent = vi.fn(async () => {});
    const done = makeManagedTorrent('a', { completed: true, seeding: true, lastEvent: 'started' });
    done.seedState.uploaded = 1000;
    done.seedState.seedTime = 72 * HOUR - 30_000;
    const next = makeManagedTorrent('b', { seeding: true, lastEvent: 'started' });
    ctx.torrents.set(done.seedState.infoHash, done);
    ctx.torrents.set(next.seedState.infoHash, next);

    tickSeedGoals(ctx, 20_000, 5000);
    expect(done.active).toBe(true);
    expect(done.seedState.goalReachedAt).toBeUndefined();

    tickSeedGoals(ctx, 20_000, 6000);
    expect(done.seedState.goalReachedAt).toBe(6000);
    expect(done.active).toBe(false);
    expect(ctx.announceForTorrent).toHaveBeenCalledWith(done.seedState.infoHash, 'stopped');
    expect(next.active).toBe(true);
  });

  it('completes a torrent that hits the max seed time without reaching its ratio', () => {
    const ctx = createTestManager({ minRatioTarget: 10, maxRatioTarget: 10, maxSeedTime: 1 });
    ctx.running = true;
    const torrent = makeManagedTorrent('a', { seeding: true, lastEvent: 'started' });
    ctx.torrents.set(torrent.seedState.infoHash, torrent);

    tickSeedGoals(ctx, HOUR, 1000);

    expect(torrent.completed).toBe(true);
    expect(torrent.seedState.goalReachedAt).toBe(1000);
  });
});
