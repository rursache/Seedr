import { createLogger } from '../shared/logger.js';
import type { SeedContext } from './seed-context.js';
import { completionReason, syncGoalReached, type CompletionReason } from './seed-goals.js';
import { releaseFinishedTorrents, releaseSkippedTorrents, activateNextQueued } from './slot-manager.js';

const logger = createLogger('completion');

const REASON_TEXT: Record<CompletionReason, string> = {
  ratio: 'Ratio target reached',
  seedTime: 'Seed time reached',
  public: 'Excluded by the private and public tracker settings',
};

export function setCompleted(ctx: SeedContext, hash: string, completed: boolean, now = Date.now()): boolean {
  const torrent = ctx.torrents.get(hash);
  if (!torrent) return false;
  const changed = torrent.completed !== completed;
  torrent.completed = completed;
  syncGoalReached(ctx.config, torrent, now);
  return changed;
}

export function refreshCompletion(ctx: SeedContext, hash: string, now = Date.now()): void {
  const torrent = ctx.torrents.get(hash);
  if (!torrent) return;
  const reason = completionReason(ctx.config, torrent);
  if (reason && !torrent.completed) {
    completeTorrent(ctx, hash, reason, now);
    return;
  }
  syncGoalReached(ctx.config, torrent, now);
}

export function completeTorrent(ctx: SeedContext, hash: string, reason: CompletionReason, now = Date.now()): void {
  const torrent = ctx.torrents.get(hash);
  if (!torrent || torrent.completed) return;

  setCompleted(ctx, hash, true, now);
  ctx.bandwidth.updateTorrent(hash, { eligible: false });
  logger.info({ name: torrent.meta.name, reason }, REASON_TEXT[reason]);
  ctx.emit('torrent:completed', { infoHash: hash, name: torrent.meta.name, reason: REASON_TEXT[reason] });

  if (ctx.config.simultaneousSeed !== -1 && torrent.active) {
    activateNextQueued(ctx);
    releaseFinishedTorrents(ctx);
  }
  releaseSkippedTorrents(ctx);
}
