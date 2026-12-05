import type { ConnectionContext } from '../network/handshake.js';
import type { SeedContext } from './seed-context.js';

export function createConnectionContext(ctx: Pick<SeedContext, 'torrents' | 'emulatorStates'>): ConnectionContext {
  const findActiveEntryId = (infoHash: string): string | null => {
    for (const [id, torrent] of ctx.torrents) {
      if (torrent.active && torrent.seedState.infoHash === infoHash) return id;
    }
    return null;
  };

  return {
    getInfoHashes: () => {
      const hashes = new Set<string>();
      for (const torrent of ctx.torrents.values()) {
        if (torrent.active) hashes.add(torrent.seedState.infoHash);
      }
      return hashes;
    },
    getPeerId: (infoHash: string) => {
      const id = findActiveEntryId(infoHash);
      return id ? ctx.emulatorStates.get(id)?.peerId ?? null : null;
    },
  };
}
