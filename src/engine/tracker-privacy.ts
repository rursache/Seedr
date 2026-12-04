import type { AppConfig, TorrentMeta, TorrentSeedState } from '../types/index.js';

export type TrackerLists = Pick<AppConfig, 'privateTrackers' | 'publicTrackers'>;
export type SeedPolicy = TrackerLists & Pick<AppConfig, 'seedPrivateTorrents' | 'seedPublicTorrents'>;
export type PrivacyOverride = 'private' | 'public';

export function trackerHost(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase() || null;
  } catch {
    return null;
  }
}

export function hostMatches(host: string, entry: string): boolean {
  const pattern = entry.trim().toLowerCase();
  return pattern !== '' && (host === pattern || host.endsWith(`.${pattern}`));
}

function anyTrackerListed(trackers: string[], list: string[]): boolean {
  return trackers.some((url) => {
    const host = trackerHost(url);
    return host !== null && list.some((entry) => hostMatches(host, entry));
  });
}

export function isPrivateTorrent(lists: TrackerLists, meta: Pick<TorrentMeta, 'isPrivate' | 'trackers'>): boolean {
  if (anyTrackerListed(meta.trackers, lists.publicTrackers)) return false;
  return meta.isPrivate || anyTrackerListed(meta.trackers, lists.privateTrackers);
}

export function shouldSeed(
  policy: SeedPolicy,
  meta: Pick<TorrentMeta, 'isPrivate' | 'trackers'>,
  seedState: Pick<TorrentSeedState, 'privacyOverride'>
): boolean {
  if (seedState.privacyOverride) return seedState.privacyOverride === 'private';
  return isPrivateTorrent(policy, meta) ? policy.seedPrivateTorrents : policy.seedPublicTorrents;
}
