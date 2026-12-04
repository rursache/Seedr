import { createLogger } from '../shared/logger.js';
import { checkTorrentEligible } from './eligibility.js';
import { setCompleted } from './completion.js';
import { completionReason } from './seed-goals.js';
import { isValidRatioOverride } from './ratio-target.js';
import { isValidSeedTimeOverride } from './seed-time-target.js';
import type { PrivacyOverride } from './tracker-privacy.js';
import type { SeedContext } from './seed-context.js';

const logger = createLogger('ratio-goal');

function refreshTorrentCompletion(ctx: SeedContext, hash: string, reason: string): void {
  const torrent = ctx.torrents.get(hash);
  if (!torrent) return;
  const completed = completionReason(ctx.config, torrent) !== null;
  if (setCompleted(ctx, hash, completed)) {
    logger.info(
      { name: torrent.meta.name, completed },
      completed ? `Torrent completed by ${reason}` : `Torrent un-completed by ${reason}`
    );
  }
  ctx.bandwidth.updateTorrent(hash, { eligible: checkTorrentEligible(ctx.config, torrent) });
}

export function refreshGoalCompletion(ctx: SeedContext): void {
  for (const hash of ctx.torrents.keys()) {
    refreshTorrentCompletion(ctx, hash, 'goal update');
  }
  ctx.rebalanceActiveTorrents();
}

export function setTorrentRatioTarget(ctx: SeedContext, hash: string, target: number | null): boolean {
  const torrent = ctx.torrents.get(hash);
  if (!torrent) return false;
  if (target !== null && !isValidRatioOverride(target)) {
    throw new Error('Ratio target must be -1 (unlimited) or a positive number');
  }

  if (target === null) delete torrent.seedState.ratioTargetOverride;
  else torrent.seedState.ratioTargetOverride = target;
  ctx.state.torrents[hash] = torrent.seedState;

  refreshTorrentCompletion(ctx, hash, 'torrent ratio target update');
  ctx.rebalanceActiveTorrents();
  return true;
}

export function setTorrentSeedTime(ctx: SeedContext, hash: string, hours: number | null): boolean {
  const torrent = ctx.torrents.get(hash);
  if (!torrent) return false;
  if (hours !== null && !isValidSeedTimeOverride(hours)) {
    throw new Error('Seed time must be -1 (no limit) or a positive number of hours');
  }

  if (hours === null) delete torrent.seedState.seedTimeOverride;
  else torrent.seedState.seedTimeOverride = hours;
  ctx.state.torrents[hash] = torrent.seedState;

  refreshTorrentCompletion(ctx, hash, 'torrent seed time update');
  ctx.rebalanceActiveTorrents();
  return true;
}

export function setTorrentPrivacy(ctx: SeedContext, hash: string, override: PrivacyOverride | null): boolean {
  const torrent = ctx.torrents.get(hash);
  if (!torrent) return false;

  if (override === null) delete torrent.seedState.privacyOverride;
  else torrent.seedState.privacyOverride = override;
  ctx.state.torrents[hash] = torrent.seedState;

  refreshTorrentCompletion(ctx, hash, 'torrent privacy update');
  ctx.rebalanceActiveTorrents();
  return true;
}
