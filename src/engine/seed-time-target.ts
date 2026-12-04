import type { TorrentSeedState } from '../types/index.js';
import type { SeedTimeRange } from '../config/seed-time-range.js';

export type SeedTimeGoalSource = Pick<TorrentSeedState, 'seedTimeRoll' | 'seedTimeOverride'>;

export function rollSeedTime(): number {
  return Math.random();
}

export function isValidSeedTimeOverride(value: number): boolean {
  return Number.isFinite(value) && (value === -1 || value > 0);
}

function rangeTarget(range: SeedTimeRange, roll: number): number | null {
  const { minSeedTime: min, maxSeedTime: max } = range;
  if (min < 0 && max < 0) return null;
  if (min < 0) return max;
  if (max < 0) return min;
  return min + roll * (max - min);
}

export function resolveSeedTimeTarget(range: SeedTimeRange, goal: SeedTimeGoalSource): number | null {
  if (goal.seedTimeOverride !== undefined) {
    return goal.seedTimeOverride > 0 ? goal.seedTimeOverride : null;
  }
  return rangeTarget(range, goal.seedTimeRoll ?? 0.5);
}
