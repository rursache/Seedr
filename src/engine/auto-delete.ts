import type { AppConfig, TorrentRuntimeState } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import type { SeedContext } from './seed-context.js';

const logger = createLogger('auto-delete');

const DAY_MS = 24 * 60 * 60 * 1000;

export function deletionDueAt(
  config: Pick<AppConfig, 'deleteCompletedAfterDays'>,
  torrent: Pick<TorrentRuntimeState, 'completed' | 'seedState'>
): number | null {
  if (config.deleteCompletedAfterDays < 0) return null;
  const completedAt = torrent.seedState.completedAt;
  if (!torrent.completed || completedAt === undefined) return null;
  return completedAt + config.deleteCompletedAfterDays * DAY_MS;
}

export function findTorrentsDueForDeletion(ctx: Pick<SeedContext, 'config' | 'torrents'>, now: number): string[] {
  const due: string[] = [];
  for (const [id, torrent] of ctx.torrents) {
    const dueAt = deletionDueAt(ctx.config, torrent);
    if (dueAt !== null && dueAt <= now) due.push(id);
  }
  return due;
}

export async function deleteDueTorrents(ctx: SeedContext, now = Date.now()): Promise<void> {
  const reason = `Deleted ${ctx.config.deleteCompletedAfterDays} days after reaching its ratio target`;
  for (const id of findTorrentsDueForDeletion(ctx, now)) {
    const name = ctx.torrents.get(id)?.meta.name;
    try {
      await ctx.removeTorrent(id, true, reason);
      logger.info({ name, days: ctx.config.deleteCompletedAfterDays }, 'Completed torrent deleted');
    } catch (error) {
      logger.error({ name, error }, 'Could not delete a completed torrent');
    }
  }
}
