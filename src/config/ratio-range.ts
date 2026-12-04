import type { AppConfig } from '../types/index.js';

export type RatioRange = Pick<AppConfig, 'minRatioTarget' | 'maxRatioTarget'>;

export function isRatioGoalEnabled(range: RatioRange): boolean {
  return range.maxRatioTarget > 0;
}

export function ratioRangeIssue(range: RatioRange): string | null {
  const { minRatioTarget: min, maxRatioTarget: max } = range;
  if (!isRatioGoalEnabled(range)) {
    return min === -1 && max === -1 ? null : 'Ratio targets must both be -1 (unlimited) or both positive';
  }
  if (min <= 0) return 'Min ratio target must be positive when a max ratio target is set';
  if (min > max) return 'Min ratio target is higher than max';
  return null;
}

export function migrateLegacyRatioTarget(raw: Record<string, unknown>): boolean {
  if (!('uploadRatioTarget' in raw)) return false;
  const legacy = raw.uploadRatioTarget;
  delete raw.uploadRatioTarget;
  if ('minRatioTarget' in raw || 'maxRatioTarget' in raw) return true;
  raw.minRatioTarget = legacy;
  raw.maxRatioTarget = legacy;
  return true;
}
