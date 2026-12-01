import { afterEach, describe, expect, it, vi } from 'vitest';
import { announceStoppedForAll } from '@src/engine/session.js';
import type { TorrentRuntimeState } from '@src/types/index.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

function setup(torrents: Array<[string, Partial<TorrentRuntimeState>]>) {
  const ctx = createTestManager();
  for (const [id, overrides] of torrents) {
    const torrent = makeManagedTorrent(id, overrides);
    ctx.torrents.set(torrent.seedState.infoHash, torrent);
  }
  return ctx;
}

describe('announceStoppedForAll', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('announces stopped only for active torrents that have not already stopped', async () => {
    const ctx = setup([
      ['a', { lastEvent: 'started' }],
      ['b', { lastEvent: 'stopped' }],
      ['c', { active: false }],
      ['d', { lastEvent: '' }],
    ]);
    ctx.announceForTorrent = vi.fn(async () => {});

    await announceStoppedForAll(ctx, 10_000);

    expect(ctx.announceForTorrent.mock.calls).toEqual([
      ['a'.repeat(40), 'stopped'],
      ['d'.repeat(40), 'stopped'],
    ]);
  });

  it('gives up waiting once the timeout passes when a tracker hangs', async () => {
    vi.useFakeTimers();
    const ctx = setup([['a', {}], ['b', {}]]);
    ctx.announceForTorrent = vi.fn((hash: string) =>
      hash === 'a'.repeat(40) ? new Promise<void>(() => {}) : Promise.resolve()
    );
    let settled = false;

    const pending = announceStoppedForAll(ctx, 10_000).then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(9_999);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toBe(true);
  });

  it('resolves as soon as every announce settles, including rejected ones', async () => {
    vi.useFakeTimers();
    const ctx = setup([['a', {}], ['b', {}]]);
    ctx.announceForTorrent = vi.fn((hash: string) =>
      hash === 'a'.repeat(40) ? Promise.reject(new Error('tracker down')) : Promise.resolve()
    );

    await announceStoppedForAll(ctx, 10_000);

    expect(vi.getTimerCount()).toBe(0);
  });
});
