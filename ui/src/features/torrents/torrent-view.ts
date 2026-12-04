import type { GoalPhase, TorrentInfo, TorrentStatus, TorrentStatusFilter } from '@/types';

export type SortField = 'name' | 'added';
export type SortDir = 'asc' | 'desc';

export interface TorrentGroupView {
  key: GoalPhase;
  name: string;
  subtitle: string;
  torrents: TorrentInfo[];
}

const PHASE_BLOCKS: Array<Omit<TorrentGroupView, 'torrents'>> = [
  { key: 'ratioAndSeedTime', name: 'Seeding (Ratio + Seeding Time)', subtitle: 'both goals pending' },
  { key: 'ratio', name: 'Seeding (Ratio)', subtitle: 'seed time reached, ratio pending' },
  { key: 'seedTime', name: 'Seeding (Seeding Time)', subtitle: 'ratio reached, announcing without upload' },
  { key: 'noGoal', name: 'Seeding (No Goal)', subtitle: 'no ratio or seed time goal set' },
  { key: 'completed', name: 'Completed', subtitle: 'both goals reached, deleted after the delay if one is set' },
  { key: 'excluded', name: 'Excluded', subtitle: 'excluded by the private and public tracker settings, never announced' },
];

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

export function groupByPhase(torrents: TorrentInfo[]): TorrentGroupView[] {
  return PHASE_BLOCKS.map((block) => ({ ...block, torrents: torrents.filter((t) => t.goalPhase === block.key) })).filter(
    (block) => block.torrents.length > 0
  );
}

export function sortIndicator(field: SortField, activeField: SortField, dir: SortDir): string {
  if (activeField !== field) return '';
  return dir === 'asc' ? ' ▲' : ' ▼';
}
