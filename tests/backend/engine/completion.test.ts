import { describe, expect, it } from 'vitest';
import { setCompleted } from '@src/engine/completion.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';

describe('setCompleted', () => {
  it('stamps when the torrent completed and reports the change', () => {
    const torrent = makeManagedTorrent('a', { completed: false });

    expect(setCompleted(torrent, true, 1_000)).toBe(true);

    expect(torrent.completed).toBe(true);
    expect(torrent.seedState.completedAt).toBe(1_000);
  });

  it('keeps the original stamp when completion is confirmed again', () => {
    const torrent = makeManagedTorrent('a', { completed: false });
    setCompleted(torrent, true, 1_000);

    expect(setCompleted(torrent, true, 9_000)).toBe(false);

    expect(torrent.seedState.completedAt).toBe(1_000);
  });

  it('clears the stamp when a higher target un-completes the torrent', () => {
    const torrent = makeManagedTorrent('a', { completed: false });
    setCompleted(torrent, true, 1_000);

    expect(setCompleted(torrent, false, 2_000)).toBe(true);

    expect(torrent.completed).toBe(false);
    expect(torrent.seedState.completedAt).toBeUndefined();
  });
});
