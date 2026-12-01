import type { AppConfig, TorrentInfo, TorrentStatus } from '@/types';

export type EligibilityRules = Pick<
  AppConfig,
  'skipIfNoPeers' | 'keepTorrentWithZeroLeechers' | 'minLeechers' | 'minSeeders'
>;

export type EligibilityInput = Pick<TorrentInfo, 'completed' | 'seeders' | 'leechers'>;

export type StatusInput = Pick<TorrentInfo, 'seeding' | 'completed' | 'consecutiveFailures'>;

export function isEligible(t: EligibilityInput, rules: EligibilityRules | null | undefined): boolean {
  if (!rules) return true;
  if (t.completed) return false;
  if (rules.skipIfNoPeers && t.seeders + t.leechers === 0) return false;
  if (!rules.keepTorrentWithZeroLeechers && t.leechers === 0) return false;
  if (t.leechers < rules.minLeechers) return false;
  if (t.seeders < rules.minSeeders) return false;
  return true;
}

export function hasStatus(t: StatusInput, status: TorrentStatus, eligible: boolean): boolean {
  if (status === 'seeding') return t.seeding && eligible;
  if (status === 'waiting') return t.seeding && !eligible && !t.completed;
  if (status === 'error') return t.consecutiveFailures > 0 && !t.seeding;
  return t.completed;
}
