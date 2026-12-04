import { isRatioGoalEnabled, type RatioRange } from '../config/ratio-range.js';
import type { TorrentSeedState } from '../types/index.js';

export type RatioGoalSource = Pick<TorrentSeedState, 'ratioRoll' | 'ratioTargetOverride'>;

export function rollRatio(): number {
  return Math.random();
}

export function isValidRatioOverride(value: number): boolean {
  return Number.isFinite(value) && (value === -1 || value > 0);
}

export function resolveRatioTarget(range: RatioRange, goal: RatioGoalSource): number | null {
  if (goal.ratioTargetOverride !== undefined) {
    return goal.ratioTargetOverride > 0 ? goal.ratioTargetOverride : null;
  }
  if (!isRatioGoalEnabled(range)) return null;
  const { minRatioTarget: min, maxRatioTarget: max } = range;
  return min + goal.ratioRoll * (max - min);
}
