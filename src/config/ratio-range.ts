import type { AppConfig } from '../types/index.js';

export type RatioRange = Pick<AppConfig, 'uploadRatioTarget' | 'maxRatioTarget'>;

export function ratioRangeIssue(range: RatioRange): string | null {
  const { uploadRatioTarget: min, maxRatioTarget: max } = range;
  if (max === -1) return null;
  if (!(min > 0)) return 'Set a min ratio target before a max ratio target';
  if (!(max >= min)) return 'Max ratio target is lower than the min ratio target';
  return null;
}

export function withUsableMaxRatio<T extends RatioRange>(config: T): { config: T; repaired: boolean } {
  if (ratioRangeIssue(config) === null) return { config, repaired: false };
  return { config: { ...config, maxRatioTarget: -1 }, repaired: true };
}
