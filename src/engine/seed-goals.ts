import type { AppConfig, TorrentRuntimeState } from '../types/index.js';
import { checkRatioTarget } from './eligibility.js';
import { resolveSeedTimeLimits } from './seed-time-target.js';

const HOUR_MS = 60 * 60 * 1000;

export type CompletionReason = 'ratio' | 'maxSeedTime';

export function seedTimeOf(torrent: TorrentRuntimeState): number {
  return torrent.seedState.seedTime ?? 0;
}

export function reachedMaxSeedTime(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  const { maxSeedTime } = resolveSeedTimeLimits(config, torrent.seedState);
  return maxSeedTime >= 0 && seedTimeOf(torrent) >= maxSeedTime * HOUR_MS;
}

export function meetsMinSeedTime(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  const { minSeedTime } = resolveSeedTimeLimits(config, torrent.seedState);
  return minSeedTime <= 0 || seedTimeOf(torrent) >= minSeedTime * HOUR_MS;
}

export function completionReason(config: AppConfig, torrent: TorrentRuntimeState): CompletionReason | null {
  if (checkRatioTarget(config, torrent)) return 'ratio';
  if (reachedMaxSeedTime(config, torrent)) return 'maxSeedTime';
  return null;
}

export function isGoalReached(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  return torrent.completed && meetsMinSeedTime(config, torrent);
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
