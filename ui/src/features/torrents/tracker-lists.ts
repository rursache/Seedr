import type { AppConfig } from '@/types';

export type TrackerListKind = 'private' | 'public';
type TrackerLists = Pick<AppConfig, 'privateTrackers' | 'publicTrackers'>;

export function trackerListOf(lists: TrackerLists, host: string): TrackerListKind | null {
  if (lists.publicTrackers.includes(host)) return 'public';
  if (lists.privateTrackers.includes(host)) return 'private';
  return null;
}

export function toggleTrackerList(lists: TrackerLists, host: string, kind: TrackerListKind): TrackerLists {
  const without = (list: string[]) => list.filter((entry) => entry !== host);
  const adding = trackerListOf(lists, host) !== kind;
  return {
    privateTrackers: adding && kind === 'private' ? [...without(lists.privateTrackers), host] : without(lists.privateTrackers),
    publicTrackers: adding && kind === 'public' ? [...without(lists.publicTrackers), host] : without(lists.publicTrackers),
  };
}
