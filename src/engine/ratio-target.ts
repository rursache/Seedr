import type { AppConfig, TorrentSeedState } from '../types/index.js';

export function ratioTargetFor(
  config: Pick<AppConfig, 'uploadRatioTarget' | 'maxRatioTarget'>,
  seedState: Pick<TorrentSeedState, 'ratioRoll'>
): number | null {
  const min = config.uploadRatioTarget;
  if (min <= 0) return null;
  const max = config.maxRatioTarget;
  if (max <= min) return min;
  return min + (seedState.ratioRoll ?? 0) * (max - min);
}
