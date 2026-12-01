import type { ConnectionContext } from '../network/handshake.js';
import type { SeedContext } from './seed-context.js';

export function createConnectionContext(ctx: Pick<SeedContext, 'torrents' | 'emulatorStates'>): ConnectionContext {
  return {
    getInfoHashes: () => {
      const hashes = new Set<string>();
      for (const [hash, torrent] of ctx.torrents) {
        if (torrent.active) hashes.add(hash);
      }
      return hashes;
    },
    getPeerId: (infoHash: string) => ctx.emulatorStates.get(infoHash)?.peerId ?? null,
  };
}
