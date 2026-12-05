import { describe, expect, it, vi } from 'vitest';
import { deleteDueTorrents, deletionDueAt, findTorrentsDueForDeletion } from '@src/engine/auto-delete.js';
import type { TorrentRuntimeState } from '@src/types/index.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function completedAt(id: string, at: number | undefined, completed = true): TorrentRuntimeState {
  const torrent = makeManagedTorrent(id, { completed });
  if (at !== undefined) torrent.seedState.completedAt = at;
  return torrent;
}

function setup(days: number, torrents: TorrentRuntimeState[]) {
  const ctx = createTestManager({ deleteCompletedAfterDays: days });
  for (const torrent of torrents) ctx.torrents.set(torrent.id, torrent);
  ctx.removeTorrent = vi.fn(async (id: string) => {
    ctx.torrents.delete(id);
  });
  return ctx;
}

describe('deletionDueAt', () => {
  it('is null while auto delete is off', () => {
    expect(deletionDueAt({ deleteCompletedAfterDays: -1 }, completedAt('a', 0))).toBeNull();
  });

  it('is null for torrents that have not reached their target', () => {
    expect(deletionDueAt({ deleteCompletedAfterDays: 2 }, completedAt('a', undefined, false))).toBeNull();
    expect(deletionDueAt({ deleteCompletedAfterDays: 2 }, completedAt('a', 5, false))).toBeNull();
  });

  it('counts the days from when the target was reached', () => {
    expect(deletionDueAt({ deleteCompletedAfterDays: 2 }, completedAt('a', 1_000))).toBe(1_000 + 2 * DAY_MS);
    expect(deletionDueAt({ deleteCompletedAfterDays: 0 }, completedAt('a', 1_000))).toBe(1_000);
  });
});

describe('findTorrentsDueForDeletion', () => {
  it('only returns completed torrents whose delay has passed', () => {
    const ctx = setup(1, [
      completedAt('a', 0),
      completedAt('b', DAY_MS),
      completedAt('c', undefined, false),
    ]);

    expect(findTorrentsDueForDeletion(ctx, DAY_MS + 1)).toEqual(['a'.repeat(40)]);
  });
});

describe('deleteDueTorrents', () => {
  it('removes due torrents together with their .torrent file and says why', async () => {
    const ctx = setup(3, [completedAt('a', 0), completedAt('b', 10 * DAY_MS)]);

    await deleteDueTorrents(ctx, 3 * DAY_MS);

    expect(ctx.removeTorrent).toHaveBeenCalledTimes(1);
    expect(ctx.removeTorrent).toHaveBeenCalledWith(
      'a'.repeat(40),
      true,
      'Deleted 3 days after reaching its ratio target'
    );
  });

  it('keeps going when one deletion fails', async () => {
    const ctx = setup(0, [completedAt('a', 0), completedAt('b', 0)]);
    ctx.removeTorrent = vi.fn(async (id: string) => {
      if (id === 'a'.repeat(40)) throw new Error('EACCES');
    });

    await expect(deleteDueTorrents(ctx, 1)).resolves.toBeUndefined();

    expect(ctx.removeTorrent).toHaveBeenCalledTimes(2);
  });

  it('does nothing while auto delete is off', async () => {
    const ctx = setup(-1, [completedAt('a', 0)]);

    await deleteDueTorrents(ctx, 100 * DAY_MS);

    expect(ctx.removeTorrent).not.toHaveBeenCalled();
  });
});
