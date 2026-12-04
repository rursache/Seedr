import type { AppConfig, GoalPhase, TorrentRuntimeState } from '../types/index.js';
import { checkRatioTarget } from './eligibility.js';
import { resolveRatioTarget } from './ratio-target.js';
import { resolveSeedTimeTarget } from './seed-time-target.js';
import { shouldSeed } from './tracker-privacy.js';

const HOUR_MS = 60 * 60 * 1000;

export type CompletionReason = 'ratio' | 'seedTime' | 'public';

export function seedTimeOf(torrent: TorrentRuntimeState): number {
  return torrent.seedState.seedTime ?? 0;
}

function hasRatioGoal(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  return resolveRatioTarget(config, torrent.seedState) !== null;
}

function hasSeedTimeGoal(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  return resolveSeedTimeTarget(config, torrent.seedState) !== null;
}

export function seedTimeReached(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  const target = resolveSeedTimeTarget(config, torrent.seedState);
  return target === null || seedTimeOf(torrent) >= target * HOUR_MS;
}

export function isSkippedPublic(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  return !shouldSeed(config, torrent.meta, torrent.seedState);
}

export function completionReason(config: AppConfig, torrent: TorrentRuntimeState): CompletionReason | null {
  if (isSkippedPublic(config, torrent)) return 'public';
  if (hasRatioGoal(config, torrent)) return checkRatioTarget(config, torrent) ? 'ratio' : null;
  if (hasSeedTimeGoal(config, torrent) && seedTimeReached(config, torrent)) return 'seedTime';
  return null;
}

export function isGoalReached(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  return torrent.completed && (isSkippedPublic(config, torrent) || seedTimeReached(config, torrent));
}

export function syncGoalReached(config: AppConfig, torrent: TorrentRuntimeState, now: number): void {
  if (isGoalReached(config, torrent)) {
    torrent.seedState.goalReachedAt ??= now;
  } else {
    delete torrent.seedState.goalReachedAt;
  }
}

export function isAccruingSeedTime(torrent: TorrentRuntimeState): boolean {
  return torrent.active && torrent.seeding && torrent.lastEvent !== 'stopped';
}

export function accrueSeedTime(torrents: Iterable<TorrentRuntimeState>, elapsedMs: number): void {
  if (elapsedMs <= 0) return;
  for (const torrent of torrents) {
    if (isAccruingSeedTime(torrent)) {
      torrent.seedState.seedTime = seedTimeOf(torrent) + elapsedMs;
    }
  }
}

export function goalPhase(config: AppConfig, torrent: TorrentRuntimeState): GoalPhase {
  if (isSkippedPublic(config, torrent)) return 'excluded';
  if (isGoalReached(config, torrent)) return 'completed';
  const ratioPending = hasRatioGoal(config, torrent) && !torrent.completed;
  const seedTimePending = !seedTimeReached(config, torrent);
  if (ratioPending && seedTimePending) return 'ratioAndSeedTime';
  if (ratioPending) return 'ratio';
  if (seedTimePending) return 'seedTime';
  return 'noGoal';
}
