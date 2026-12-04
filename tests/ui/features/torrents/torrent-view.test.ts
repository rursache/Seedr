import { describe, expect, it } from 'vitest';
import {
  filterTorrents,
  groupByPhase,
  sortIndicator,
  sortTorrents,
} from '@ui/features/torrents/torrent-view';
import type { TorrentInfo, TorrentStatus } from '@ui/types';
import { listedTorrent } from '../../helpers';

const torrent = (name: string, overrides: Partial<TorrentInfo> = {}) =>
  listedTorrent({ infoHash: name, name, fileName: `${name.toLowerCase()}.torrent`, ...overrides }) as TorrentInfo;

const names = (list: TorrentInfo[]) => list.map((t) => t.name);
const never = () => false;

describe('filterTorrents', () => {
  const list = [
    torrent('Ubuntu', { fileName: 'linux-iso.torrent', seeding: true }),
    torrent('Debian', { consecutiveFailures: 2 }),
    torrent('Fedora', { seeding: true }),
  ];
  const isSeeding = (t: TorrentInfo, status: TorrentStatus) => status === 'seeding' && t.seeding;

  it('returns everything without a search or status', () => {
    expect(names(filterTorrents(list, '', null, never))).toEqual(['Ubuntu', 'Debian', 'Fedora']);
  });

  it('matches the search against name or file name, ignoring case and padding', () => {
    expect(names(filterTorrents(list, '  DEB ', null, never))).toEqual(['Debian']);
    expect(names(filterTorrents(list, 'linux', null, never))).toEqual(['Ubuntu']);
  });

  it('narrows by status using the supplied rule and combines it with the search', () => {
    expect(names(filterTorrents(list, '', 'seeding', isSeeding))).toEqual(['Ubuntu', 'Fedora']);
    expect(names(filterTorrents(list, 'fed', 'seeding', isSeeding))).toEqual(['Fedora']);
  });
});

describe('sortTorrents', () => {
  const list = [
    torrent('beta', { addedIndex: 2 }),
    torrent('Alpha', { addedIndex: 1 }),
    torrent('gamma', { addedIndex: 0 }),
  ];

  it('sorts by name without regard to case, in either direction', () => {
    expect(names(sortTorrents(list, 'name', 'asc'))).toEqual(['Alpha', 'beta', 'gamma']);
    expect(names(sortTorrents(list, 'name', 'desc'))).toEqual(['gamma', 'beta', 'Alpha']);
  });

  it('sorts by the order torrents were added', () => {
    expect(names(sortTorrents(list, 'added', 'asc'))).toEqual(['gamma', 'Alpha', 'beta']);
    expect(names(sortTorrents(list, 'added', 'desc'))).toEqual(['beta', 'Alpha', 'gamma']);
  });

  it('leaves the input untouched', () => {
    sortTorrents(list, 'name', 'asc');
    expect(names(list)).toEqual(['beta', 'Alpha', 'gamma']);
  });
});

describe('groupByPhase', () => {
  it('splits torrents into goal blocks in a fixed order, skips empty ones and keeps row order', () => {
    const groups = groupByPhase([
      torrent('One', { goalPhase: 'completed' }),
      torrent('Two', { goalPhase: 'seedTime' }),
      torrent('Three', { goalPhase: 'ratioAndSeedTime' }),
      torrent('Four', { goalPhase: 'excluded' }),
      torrent('Five', { goalPhase: 'seedTime' }),
    ]);

    expect(groups.map((g) => [g.name, names(g.torrents)])).toEqual([
      ['Seeding (Ratio + Seeding Time)', ['Three']],
      ['Seeding (Seeding Time)', ['Two', 'Five']],
      ['Completed', ['One']],
      ['Excluded', ['Four']],
    ]);
  });
});

describe('sortIndicator', () => {
  it('marks only the active field with its direction', () => {
    expect(sortIndicator('name', 'name', 'asc')).toBe(' ▲');
    expect(sortIndicator('name', 'name', 'desc')).toBe(' ▼');
    expect(sortIndicator('added', 'name', 'asc')).toBe('');
  });
});
