import type { TorrentInfo, TorrentStatus, TorrentStatusFilter } from '@/types';
import { trackerHost, trackerName } from './tracker';

export type SortField = 'name' | 'added';
export type SortDir = 'asc' | 'desc';

export interface TorrentGroupView {
  host: string;
  name: string;
  torrents: TorrentInfo[];
}

export function filterTorrents(
  torrents: TorrentInfo[],
  search: string,
  status: TorrentStatusFilter,
  matches: (t: TorrentInfo, status: TorrentStatus) => boolean
): TorrentInfo[] {
  const q = search.toLowerCase().trim();
  return torrents.filter((t) => {
    if (status && !matches(t, status)) return false;
    if (!q) return true;
    return t.name.toLowerCase().includes(q) || t.fileName.toLowerCase().includes(q);
  });
}

export function sortTorrents(torrents: TorrentInfo[], field: SortField, dir: SortDir): TorrentInfo[] {
  const sign = dir === 'asc' ? 1 : -1;
  const list = [...torrents];
  if (field === 'name') {
    list.sort((a, b) => sign * a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  } else {
    list.sort((a, b) => sign * (a.addedIndex - b.addedIndex));
  }
  return list;
}

export function groupByTracker(torrents: TorrentInfo[]): TorrentGroupView[] {
  const groups = new Map<string, TorrentInfo[]>();
  for (const t of torrents) {
    const host = trackerHost(t.tracker);
    if (!groups.has(host)) groups.set(host, []);
    groups.get(host)!.push(t);
  }
  return [...groups.entries()]
    .map(([host, list]) => ({ host, name: trackerName(host), torrents: list }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export function sortIndicator(field: SortField, activeField: SortField, dir: SortDir): string {
  if (activeField !== field) return '';
  return dir === 'asc' ? ' ▲' : ' ▼';
}
