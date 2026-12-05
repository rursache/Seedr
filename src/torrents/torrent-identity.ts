import { createHash } from 'node:crypto';
import type { TorrentMeta } from '../types/index.js';

export function torrentEntryId(meta: Pick<TorrentMeta, 'infoHash' | 'trackers'>): string {
  const hash = createHash('sha1').update(meta.infoHash);
  for (const tracker of [...meta.trackers].sort()) {
    hash.update(`\n${tracker}`);
  }
  return hash.digest('hex');
}
