import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMock, jsonResponse, resetStoreEnv, socketModuleMock } from '../../helpers';

vi.mock('@ui/services/socket', () => socketModuleMock());

import { useTorrentUpload } from '@ui/features/torrents/useTorrentUpload';
import { pickTorrentFiles, uploadSummary } from '@ui/features/torrents/upload-files';

const file = (name: string) => new File(['x'], name);

describe('useTorrentUpload', () => {
  beforeEach(() => {
    resetStoreEnv();
  });

  it('counts a refused upload as a failure', async () => {
    fetchMock().mockImplementation(async (url, init) => {
      if (init?.method !== 'POST') return jsonResponse([]) as any;
      const name = (init.body as FormData).get('file') as File;
      return name.name === 'dupe.torrent'
        ? (jsonResponse({ error: 'Torrent already loaded or invalid' }, false, 409) as any)
        : (jsonResponse({ success: true }) as any);
    });

    const { upload, uploading } = useTorrentUpload();
    const pending = upload([file('new.torrent'), file('dupe.torrent')]);
    expect(uploading.value).toBe(true);

    expect(await pending).toEqual({ text: 'Uploaded 1, failed 1', error: true });
    expect(uploading.value).toBe(false);
  });

  it('shows the server reason when a single upload is refused', async () => {
    fetchMock().mockResolvedValueOnce(
      jsonResponse({ error: 'Torrent already loaded, enable duplicate torrents in Settings to add it again' }, false, 409) as any
    );

    const { upload } = useTorrentUpload();

    expect(await upload([file('dupe.torrent')])).toEqual({
      text: 'Torrent already loaded, enable duplicate torrents in Settings to add it again',
      error: true,
    });
  });

  it('counts a network error as a failure and keeps going', async () => {
    fetchMock()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValue(jsonResponse({ success: true }) as any);

    const { upload } = useTorrentUpload();

    expect(await upload([file('a.torrent'), file('b.torrent')])).toEqual({
      text: 'Uploaded 1, failed 1',
      error: true,
    });
  });
});

describe('upload helpers', () => {
  it('keeps only .torrent files', () => {
    const picked = pickTorrentFiles([file('a.torrent'), file('notes.txt'), file('b.torrent.bak'), file('c.torrent')]);
    expect(picked.map((f) => f.name)).toEqual(['a.torrent', 'c.torrent']);
  });

  it('summarises single, multiple and partially failed uploads', () => {
    expect(uploadSummary(1, 0)).toEqual({ text: 'Torrent uploaded', error: false });
    expect(uploadSummary(3, 0)).toEqual({ text: '3 torrents uploaded', error: false });
    expect(uploadSummary(0, 2)).toEqual({ text: 'Uploaded 0, failed 2', error: true });
  });
});
