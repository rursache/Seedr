import type { AppConfig } from '../types/index.js';

export type SeedTimeRange = Pick<AppConfig, 'minSeedTime' | 'maxSeedTime'>;

export function seedTimeRangeIssue(range: SeedTimeRange): string | null {
  const { minSeedTime: min, maxSeedTime: max } = range;
  if (min >= 0 && max >= 0 && min > max) return 'Min seed time is higher than max';
  return null;
}
