import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket, resetStoreEnv, socketModuleMock, stateWith, wireTorrent } from '../helpers';

vi.mock('@ui/services/socket', () => socketModuleMock());

import { useSeedrStore } from '@ui/stores/seedr';

describe('Seedr store counts and status filter', () => {
  let socket: FakeSocket;

  beforeEach(() => {
    socket = resetStoreEnv();
  });

  it('exposes computed counts using config-based eligibility rules', () => {
    const store = useSeedrStore();
    store.config = {
      keepTorrentWithZeroLeechers: false,
      skipIfNoPeers: true,
      minLeechers: 1,
      minSeeders: 1,
    } as any;

    socket.emitLocal('state', stateWith([
      wireTorrent('Active', 'a', { seeders: 4, leechers: 3, active: true, seeding: true }),
      wireTorrent('Waiting', 'b', { seeders: 0, leechers: 0, active: false, seeding: true, lastFailureTransient: true }),
      wireTorrent('Errored', 'c', { seeders: 2, leechers: 2, active: false, consecutiveFailures: 2 }),
      wireTorrent('Completed', 'd', { seeders: 2, leechers: 2, active: false, seeding: true, completed: true, goalReached: true }),
    ]));

    expect(store.activeCount).toBe(1);
    expect(store.seedingCount).toBe(1);
    expect(store.waitingCount).toBe(1);
    expect(store.errorCount).toBe(1);
    expect(store.completedCount).toBe(1);
    expect(store.isSeeding).toBe(true);
    expect(store.torrents[1]?.lastFailureTransient).toBe(true);
  });

  it('is not seeding while stopped even when torrents qualify', () => {
    const store = useSeedrStore();
    socket.emitLocal('state', stateWith([wireTorrent('Seeding', 'a', { seeding: true })], false));

    expect(store.seedingCount).toBe(1);
    expect(store.isSeeding).toBe(false);
  });

  it('treats every torrent as eligible until config has loaded', () => {
    const store = useSeedrStore();
    socket.emitLocal('state', stateWith([wireTorrent('Lonely', 'a', { seeding: true, seeders: 0, leechers: 0 })]));

    expect(store.config).toBeNull();
    expect(store.seedingCount).toBe(1);
    expect(store.waitingCount).toBe(0);
  });

  it('starts with no filter', () => {
    expect(useSeedrStore().statusFilter).toBeNull();
  });

  it('matches each status against the same rules as the counts', () => {
    const store = useSeedrStore();
    store.config = { keepTorrentWithZeroLeechers: true, skipIfNoPeers: true, minLeechers: 1, minSeeders: 1 } as any;
    socket.emitLocal('state', stateWith([
      wireTorrent('Seeding', 'a', { seeders: 5, leechers: 5, seeding: true }),
      wireTorrent('Waiting', 'b', { seeders: 0, leechers: 0, seeding: true, lastFailureTransient: true }),
      wireTorrent('Errored', 'c', { consecutiveFailures: 3 }),
      wireTorrent('Done', 'd', { seeding: true, completed: true, goalReached: true }),
    ]));

    const named = (n: string) => store.torrents.find((t) => t.name === n)!;

    expect(store.matchesStatus(named('Seeding'), 'seeding')).toBe(true);
    expect(store.matchesStatus(named('Waiting'), 'waiting')).toBe(true);
    expect(store.matchesStatus(named('Errored'), 'error')).toBe(true);
    expect(store.matchesStatus(named('Done'), 'completed')).toBe(true);

    expect(store.matchesStatus(named('Seeding'), 'error')).toBe(false);
    expect(store.matchesStatus(named('Errored'), 'seeding')).toBe(false);
    expect(store.matchesStatus(named('Done'), 'seeding')).toBe(false);
  });

  it('toggles the same status off and replaces a different one', () => {
    const store = useSeedrStore();

    store.toggleStatusFilter('seeding');
    expect(store.statusFilter).toBe('seeding');

    store.toggleStatusFilter('error');
    expect(store.statusFilter).toBe('error');

    store.toggleStatusFilter('error');
    expect(store.statusFilter).toBeNull();
  });
});
