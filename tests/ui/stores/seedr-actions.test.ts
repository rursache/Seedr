import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMock, jsonResponse, listedTorrent, resetStoreEnv, socketModuleMock } from '../helpers';

vi.mock('@ui/services/socket', () => socketModuleMock());

import { useSeedrStore } from '@ui/stores/seedr';

describe('Seedr store REST actions', () => {
  beforeEach(() => {
    resetStoreEnv();
  });

  it('loads everything the dashboard needs on init', async () => {
    const store = useSeedrStore();
    store.init();

    const urls = fetchMock().mock.calls.map(([url]) => url);
    expect(urls).toEqual([
      '/api/config',
      '/api/config/clients',
      '/api/control/status',
      '/api/torrents',
      '/api/version',
      '/api/events',
    ]);
  });

  it('fetches config, clients, and version data through the REST helpers', async () => {
    fetchMock()
      .mockResolvedValueOnce(jsonResponse({ client: 'qbittorrent', showFileName: true }) as any)
      .mockResolvedValueOnce(jsonResponse(['qbittorrent-5.1.4.client']) as any)
      .mockResolvedValueOnce(jsonResponse({ version: '1.0.0', commit: 'abc', buildDate: 'today', isTagged: true }) as any);

    const store = useSeedrStore();
    await store.fetchConfig();
    await store.fetchClients();
    await store.fetchVersion();

    expect(store.config?.client).toBe('qbittorrent');
    expect(store.configLoaded).toBe(true);
    expect(store.clients).toEqual(['qbittorrent-5.1.4.client']);
    expect(store.versionInfo?.version).toBe('1.0.0');
  });

  it('leaves config unloaded when the request fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock().mockResolvedValueOnce(jsonResponse({}, false, 500) as any);

    const store = useSeedrStore();
    await store.fetchConfig();

    expect(store.config).toBeNull();
    expect(store.configLoaded).toBe(false);
  });

  it('updates config through the REST helper', async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse({ client: 'rtorrent', simultaneousSeed: 5 }) as any);

    const store = useSeedrStore();
    await store.updateConfig({ simultaneousSeed: 5 });

    expect(fetchMock()).toHaveBeenCalledWith('/api/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ simultaneousSeed: 5 }),
    });
    expect(store.config?.client).toBe('rtorrent');
    expect(store.config?.simultaneousSeed).toBe(5);
  });

  it('removes a torrent optimistically and refetches when delete fails', async () => {
    fetchMock()
      .mockResolvedValueOnce(jsonResponse({}, false, 500) as any)
      .mockResolvedValueOnce(jsonResponse([listedTorrent({ infoHash: 'kept', name: 'Kept', leechers: 1 })]) as any);

    const store = useSeedrStore();
    store.torrents = [
      { infoHash: 'gone', name: 'Gone' },
      { infoHash: 'kept', name: 'Kept' },
    ] as any;

    await store.removeTorrent('gone');

    expect(fetchMock()).toHaveBeenNthCalledWith(1, '/api/torrents/gone', { method: 'DELETE' });
    expect(fetchMock()).toHaveBeenNthCalledWith(2, '/api/torrents');
    expect(store.torrents).toHaveLength(1);
    expect(store.torrents[0]?.infoHash).toBe('kept');
  });

  it('posts an upload and refreshes the list when the server accepts it', async () => {
    fetchMock()
      .mockResolvedValueOnce(jsonResponse({ success: true }) as any)
      .mockResolvedValueOnce(jsonResponse([listedTorrent()]) as any);

    const store = useSeedrStore();
    const result = await store.uploadTorrent(new File(['x'], 'one.torrent'));

    expect(result).toEqual({ success: true });
    expect(fetchMock().mock.calls[0]?.[0]).toBe('/api/torrents');
    expect(fetchMock().mock.calls[0]?.[1]).toMatchObject({ method: 'POST' });
    expect(store.torrents[0]?.name).toBe('Torrent One');
  });

  it('rejects an upload the server refuses instead of reporting success', async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse({ error: 'Torrent already loaded or invalid' }, false, 409) as any);

    const store = useSeedrStore();

    await expect(store.uploadTorrent(new File(['x'], 'dupe.torrent'))).rejects.toThrow('HTTP 409');
    expect(fetchMock()).toHaveBeenCalledTimes(1);
  });

  it('posts control and announce helpers to the expected endpoints', async () => {
    fetchMock().mockResolvedValue(jsonResponse({}) as any);

    const store = useSeedrStore();
    await store.checkPort();
    await store.forceAnnounce('abc123');
    await store.startSeeding();
    await store.stopSeeding();

    expect(fetchMock()).toHaveBeenNthCalledWith(1, '/api/control/port-check', { method: 'POST' });
    expect(fetchMock()).toHaveBeenNthCalledWith(2, '/api/torrents/abc123/announce', { method: 'POST' });
    expect(fetchMock()).toHaveBeenNthCalledWith(3, '/api/control/start', { method: 'POST' });
    expect(fetchMock()).toHaveBeenNthCalledWith(4, '/api/control/stop', { method: 'POST' });
  });

  it('sends a per torrent ratio goal and reports whether the server accepted it', async () => {
    const store = useSeedrStore();

    fetchMock().mockResolvedValueOnce(jsonResponse({ success: true }) as any);
    expect(await store.setRatioTarget('abc123', 2.5)).toBe(true);
    expect(fetchMock()).toHaveBeenLastCalledWith('/api/torrents/abc123/ratio-target', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ratioTarget: 2.5 }),
    });

    fetchMock().mockResolvedValueOnce(jsonResponse({ error: 'bad' }, false, 400) as any);
    expect(await store.setRatioTarget('abc123', null)).toBe(false);
    expect(fetchMock().mock.lastCall?.[1]).toMatchObject({ body: JSON.stringify({ ratioTarget: null }) });
  });

  it('sends a per torrent seed time and reports whether the server accepted it', async () => {
    const store = useSeedrStore();

    fetchMock().mockResolvedValueOnce(jsonResponse({ success: true }) as any);
    expect(await store.setSeedTime('abc123', 72)).toBe(true);
    expect(fetchMock()).toHaveBeenLastCalledWith('/api/torrents/abc123/seed-time', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seedTime: 72 }),
    });

    fetchMock().mockResolvedValueOnce(jsonResponse({ error: 'bad' }, false, 400) as any);
    expect(await store.setSeedTime('abc123', null)).toBe(false);
  });

  it('sends a per torrent privacy override', async () => {
    const store = useSeedrStore();

    fetchMock().mockResolvedValueOnce(jsonResponse({ success: true }) as any);
    expect(await store.setPrivacy('abc123', 'private')).toBe(true);
    expect(fetchMock()).toHaveBeenLastCalledWith('/api/torrents/abc123/privacy', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ privacy: 'private' }),
    });
  });

  it('keeps an action pending until the engine confirms it', async () => {
    fetchMock().mockResolvedValue(jsonResponse({}) as any);

    const store = useSeedrStore();
    await store.startSeeding();

    expect(store.actionPending).toBe(true);
  });

  it('resets pending actions when a control request fails', async () => {
    fetchMock().mockRejectedValueOnce(new Error('network down'));

    const store = useSeedrStore();
    await store.startSeeding();
    expect(store.actionPending).toBe(false);

    fetchMock().mockRejectedValueOnce(new Error('network down'));
    await store.stopSeeding();
    expect(store.actionPending).toBe(false);
  });
});
