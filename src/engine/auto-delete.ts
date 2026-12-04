import type { AppConfig, TorrentRuntimeState } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import type { SeedContext } from './seed-context.js';

const logger = createLogger('auto-delete');

const DAY_MS = 24 * 60 * 60 * 1000;

export const AUTO_DELETE_REASON = 'Deleted after reaching its goal';

export function deletionDueAt(config: AppConfig, torrent: TorrentRuntimeState): number | null {
  if (config.deleteCompletedAfterDays < 0) return null;
  if (!torrent.completed || torrent.seedState.goalReachedAt === undefined) return null;
  return torrent.seedState.goalReachedAt + config.deleteCompletedAfterDays * DAY_MS;
}

export function findTorrentsDueForDeletion(ctx: SeedContext, now = Date.now()): string[] {
  const due: string[] = [];
  for (const [hash, torrent] of ctx.torrents) {
    const dueAt = deletionDueAt(ctx.config, torrent);
    if (dueAt !== null && dueAt <= now) due.push(hash);
  }
  return due;
}

export async function deleteCompletedTorrents(ctx: SeedContext, now = Date.now()): Promise<void> {
  for (const hash of findTorrentsDueForDeletion(ctx, now)) {
    const name = ctx.torrents.get(hash)?.meta.name;
    try {
      await ctx.removeTorrent(hash, true, AUTO_DELETE_REASON);
      logger.info({ name, days: ctx.config.deleteCompletedAfterDays }, 'Completed torrent deleted');
    } catch (error) {
      logger.error({ name, error }, 'Failed to delete a completed torrent');
    }
  }
}
