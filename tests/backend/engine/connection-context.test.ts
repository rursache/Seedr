import { describe, expect, it } from 'vitest';
import { createConnectionContext } from '@src/engine/connection-context.js';
import type { EmulatorState, TorrentRuntimeState } from '@src/types/index.js';
import { makeEmulatorState, makeManagedTorrent } from '@tests/helpers/fixtures.js';

function entry(id: string, active: boolean, peerId: string): [TorrentRuntimeState, EmulatorState] {
  const torrent = makeManagedTorrent('a', { id, active });
  return [torrent, makeEmulatorState({ peerId: Buffer.from(peerId) })];
}

function contextFor(entries: Array<[TorrentRuntimeState, EmulatorState]>) {
  const torrents = new Map(entries.map(([t]) => [t.id, t]));
  const emulatorStates = new Map(entries.map(([t, e]) => [t.id, e]));
  return createConnectionContext({ torrents, emulatorStates });
}

const infoHash = 'a'.repeat(40);

describe('createConnectionContext', () => {
  it('answers handshakes by info hash, not by entry id', () => {
    const ctx = contextFor([entry('1'.repeat(40), true, '-qB5140-000000000001')]);

    expect(ctx.getInfoHashes()).toEqual(new Set([infoHash]));
    expect(ctx.getPeerId(infoHash)?.toString()).toBe('-qB5140-000000000001');
    expect(ctx.getPeerId('1'.repeat(40))).toBeNull();
  });

  it('uses the peer id of an active copy when one torrent is loaded with several trackers', () => {
    const ctx = contextFor([
      entry('1'.repeat(40), false, '-qB5140-000000000001'),
      entry('2'.repeat(40), true, '-qB5140-000000000002'),
    ]);

    expect(ctx.getPeerId(infoHash)?.toString()).toBe('-qB5140-000000000002');
  });

  it('ignores torrents that are queued', () => {
    const ctx = contextFor([entry('1'.repeat(40), false, '-qB5140-000000000001')]);

    expect(ctx.getInfoHashes().size).toBe(0);
    expect(ctx.getPeerId(infoHash)).toBeNull();
  });
});
