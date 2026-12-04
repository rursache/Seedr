import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket, fetchMock, jsonResponse, listedTorrent, resetStoreEnv, socketModuleMock, stateWith } from '../helpers';

vi.mock('@ui/services/socket', () => socketModuleMock());

import { useSeedrStore } from '@ui/stores/seedr';

describe('Seedr store socket bindings', () => {
  let socket: FakeSocket;

  beforeEach(() => {
    socket = resetStoreEnv();
  });

  it('maps websocket state payloads into torrent rows and clears pending actions', () => {
    const store = useSeedrStore();
    store.actionPending = true;

    socket.emitLocal('state', stateWith([
      {
        meta: { name: 'Ubuntu ISO', filePath: '/tmp/ubuntu.torrent', totalSize: 1024 },
        seedState: { infoHash: 'abc123', uploaded: 2048, seedTime: 3_600_000 },
        reportedUploaded: 1024,
        seeders: 10,
        leechers: 4,
        active: true,
        seeding: true,
        completed: false,
        lastFailureTransient: false,
        currentTracker: 'http://tracker.example.com/announce',
        uploadRate: 512,
        consecutiveFailures: 0,
      },
    ]));

    expect(store.status?.running).toBe(true);
    expect(store.torrents).toHaveLength(1);
    expect(store.torrents[0]).toMatchObject({
      infoHash: 'abc123',
      name: 'Ubuntu ISO',
      fileName: 'ubuntu.torrent',
      size: 1024,
      uploaded: 2048,
      reportedUploaded: 1024,
      seedTime: 3_600_000,
      tracker: 'http://tracker.example.com/announce',
      active: true,
      seeding: true,
      lastFailureTransient: false,
      addedIndex: 0,
    });
    expect(store.actionPending).toBe(false);
  });

  it('fills defaults for missing wire fields and keeps the wire order as addedIndex', () => {
    const store = useSeedrStore();

    socket.emitLocal('state', stateWith([
      { active: false },
      { meta: { infoHash: 'from-meta', name: 'Second' }, active: true },
    ]));

    expect(store.torrents[0]).toEqual({
      infoHash: '',
      name: 'Unknown',
      fileName: '',
      size: 0,
      uploaded: 0,
      reportedUploaded: 0,
      seedTime: 0,
      seeders: 0,
      leechers: 0,
      active: false,
      seeding: false,
      completed: false,
      lastFailureTransient: false,
      tracker: '',
      uploadRate: 0,
      consecutiveFailures: 0,
      addedIndex: 0,
      ratioTarget: null,
      ratioTargetOverridden: false,
      seedTimeTarget: null,
      seedTimeOverridden: false,
      skippedPublic: false,
      goalReached: false,
      goalPhase: 'ratioAndSeedTime',
      deletesAt: null,
      privacyOverride: null,
    });
    expect(store.torrents[1]).toMatchObject({ infoHash: 'from-meta', name: 'Second', addedIndex: 1 });
  });

  it('clears pending actions when the engine reports started or stopped', () => {
    const store = useSeedrStore();

    store.actionPending = true;
    socket.emitLocal('started');
    expect(store.actionPending).toBe(false);

    store.actionPending = true;
    socket.emitLocal('stopped');
    expect(store.actionPending).toBe(false);
  });

  it('refreshes the torrent list when a torrent is added', async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse([listedTorrent()]) as any);

    const store = useSeedrStore();
    socket.emitLocal('torrent:added', { infoHash: 'hash-1', name: 'Torrent One' });

    expect(fetchMock()).toHaveBeenCalledWith('/api/torrents');
    await vi.waitFor(() => expect(store.torrents[0]?.name).toBe('Torrent One'));
  });

  it('refreshes the torrent list when a torrent is removed', async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse([]) as any);

    const store = useSeedrStore();
    store.torrents = [listedTorrent()] as any;
    socket.emitLocal('torrent:removed', { infoHash: 'hash-1' });

    await vi.waitFor(() => expect(store.torrents).toEqual([]));
  });

  it('applies config pushed by the server and marks it loaded', () => {
    const store = useSeedrStore();

    socket.emitLocal('config:updated', { client: 'deluge', theme: 'ember' });

    expect(store.config?.theme).toBe('ember');
    expect(store.configLoaded).toBe(true);
  });

  it('clears live state on websocket disconnect', () => {
    const store = useSeedrStore();
    store.status = { running: true } as any;
    store.torrents = [{ infoHash: 'abc' }] as any;

    socket.emitLocal('disconnect');

    expect(store.status).toBeNull();
    expect(store.torrents).toEqual([]);
  });
});
