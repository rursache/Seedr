import type { TorrentRuntimeState } from '../types/index.js';

export function setCompleted(torrent: TorrentRuntimeState, completed: boolean, now = Date.now()): boolean {
  const changed = torrent.completed !== completed;
  torrent.completed = completed;
  if (completed) torrent.seedState.completedAt ??= now;
  else delete torrent.seedState.completedAt;
  return changed;
}
