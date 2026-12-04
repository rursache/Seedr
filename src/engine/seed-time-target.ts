import type { TorrentSeedState } from '../types/index.js';

export interface SeedTimeLimits {
  minSeedTime: number;
  maxSeedTime: number;
}

export function isValidSeedTimeOverride(value: number): boolean {
  return Number.isFinite(value) && (value === -1 || value > 0);
}

export function resolveSeedTimeLimits(
  config: SeedTimeLimits,
  seedState: Pick<TorrentSeedState, 'seedTimeOverride'>
): SeedTimeLimits {
  const override = seedState.seedTimeOverride;
  if (override === undefined) return { minSeedTime: config.minSeedTime, maxSeedTime: config.maxSeedTime };
  return { minSeedTime: override, maxSeedTime: override };
}
