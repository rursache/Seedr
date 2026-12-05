import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readdirSync, rmSync } from 'node:fs';
import { basename } from 'node:path';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyMultipart from '@fastify/multipart';
import { TORRENTS_DIR, ensureDataDirs } from '@src/config/paths.js';
import { registerTorrentRoutes } from '@src/web/routes/torrent-routes.js';
import { createMockSeedManager } from '@tests/helpers/web.js';

const BOUNDARY = 'seedr-test-boundary';

function upload(server: FastifyInstance, filename: string) {
  const payload = [
    `--${BOUNDARY}`,
    `Content-Disposition: form-data; name="file"; filename="${filename}"`,
    'Content-Type: application/x-bittorrent',
    '',
    'd4:infod4:name4:testee',
    `--${BOUNDARY}--`,
    '',
  ].join('\r\n');
  return server.inject({
    method: 'POST',
    url: '/api/torrents',
    payload,
    headers: { 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
  });
}

const storedFiles = () => readdirSync(TORRENTS_DIR).sort();

describe('POST /api/torrents', () => {
  let server: FastifyInstance;
  let mockSM: ReturnType<typeof createMockSeedManager>;

  beforeEach(async () => {
    rmSync(TORRENTS_DIR, { recursive: true, force: true });
    ensureDataDirs();
    server = Fastify();
    await server.register(fastifyMultipart);
    mockSM = createMockSeedManager();
    registerTorrentRoutes(server, mockSM);
    await server.ready();
  });

  afterEach(async () => {
    await server.close();
  });

  it('stores a second upload with the same filename next to the first instead of overwriting it', async () => {
    const first = await upload(server, 'Release.torrent');
    const second = await upload(server, 'Release.torrent');

    expect(first.json()).toEqual({ success: true, filename: 'Release.torrent' });
    expect(second.json()).toEqual({ success: true, filename: 'Release (2).torrent' });
    expect(storedFiles()).toEqual(['Release (2).torrent', 'Release.torrent']);
    expect(mockSM.addTorrent.mock.calls.map(([path]: [string]) => basename(path))).toEqual([
      'Release.torrent',
      'Release (2).torrent',
    ]);
  });

  it('deletes only its own copy and explains how to allow duplicates when the info hash is already loaded', async () => {
    await upload(server, 'Release.torrent');
    mockSM.addTorrent.mockReturnValueOnce('duplicate-info-hash');

    const res = await upload(server, 'Release.torrent');

    expect(res.statusCode).toBe(409);
    expect(res.json().error).toMatch(/enable duplicate torrents in Settings/);
    expect(storedFiles()).toEqual(['Release.torrent']);
  });

  it.each([
    ['already-loaded', /same trackers/],
    ['invalid', /Not a valid/],
  ])('rejects a %s torrent with its own reason', async (result, message) => {
    mockSM.addTorrent.mockReturnValueOnce(result);

    const res = await upload(server, 'Release.torrent');

    expect(res.statusCode).toBe(409);
    expect(res.json().error).toMatch(message);
    expect(storedFiles()).toEqual([]);
  });

  it('rejects files that are not torrents without writing them', async () => {
    const res = await upload(server, 'notes.txt');

    expect(res.statusCode).toBe(400);
    expect(storedFiles()).toEqual([]);
    expect(mockSM.addTorrent).not.toHaveBeenCalled();
  });
});
