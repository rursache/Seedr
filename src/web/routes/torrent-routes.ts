import type { FastifyInstance } from 'fastify';
import { existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { TORRENTS_DIR } from '../../config/paths.js';
import type { SeedManager } from '../../engine/seed-manager.js';
import { uniqueTorrentFilename } from '../../torrents/torrent-filename.js';
import type { AddTorrentResult } from '../../types/index.js';

const ENTRY_ID_RE = /^[0-9a-f]{40}$/i;

const REJECTION_MESSAGES: Record<Exclude<AddTorrentResult, 'added'>, string> = {
  'already-loaded': 'Torrent already loaded with the same trackers',
  'duplicate-info-hash': 'Torrent already loaded, enable duplicate torrents in Settings to add it again',
  invalid: 'Not a valid .torrent file',
};

export function registerTorrentRoutes(server: FastifyInstance, seedManager: SeedManager): void {
  server.get('/api/torrents', async () => {
    return seedManager.getTorrentList();
  });

  server.post('/api/torrents', async (request, reply) => {
    let data;
    try {
      data = await request.file();
    } catch {
      return reply.status(400).send({ error: 'Invalid multipart request' });
    }
    if (!data) {
      return reply.status(400).send({ error: 'No file uploaded' });
    }

    const buffer = await data.toBuffer();
    const uploadedName = basename(data.filename);

    if (!uploadedName.endsWith('.torrent')) {
      return reply.status(400).send({ error: 'File must be a .torrent' });
    }

    const safeFilename = uniqueTorrentFilename(uploadedName, (name) =>
      existsSync(resolve(TORRENTS_DIR, name))
    );
    const filePath = resolve(TORRENTS_DIR, safeFilename);
    if (!filePath.startsWith(resolve(TORRENTS_DIR))) {
      return reply.status(400).send({ error: 'Invalid filename' });
    }

    writeFileSync(filePath, buffer, { flag: 'wx' });

    const result = seedManager.addTorrent(filePath);
    if (result !== 'added') {
      try { unlinkSync(filePath); } catch {}
      return reply.status(409).send({ error: REJECTION_MESSAGES[result] });
    }

    return { success: true, filename: safeFilename };
  });

  server.delete<{ Params: { id: string } }>(
    '/api/torrents/:id',
    async (request, reply) => {
      const { id } = request.params;
      if (!ENTRY_ID_RE.test(id)) {
        return reply.status(400).send({ error: 'Invalid torrent id format' });
      }
      const torrents = seedManager.getTorrentList();
      const torrent = torrents.find((t) => t.id === id);

      if (!torrent) {
        return reply.status(404).send({ error: 'Torrent not found' });
      }

      try {
        await seedManager.removeTorrent(id, true);
      } catch {
        return reply
          .status(500)
          .send({ error: 'Could not delete the .torrent file, so the torrent was left loaded' });
      }

      return { success: true };
    }
  );

  server.post<{ Params: { id: string } }>(
    '/api/torrents/:id/announce',
    async (request, reply) => {
      const { id } = request.params;
      if (!ENTRY_ID_RE.test(id)) {
        return reply.status(400).send({ error: 'Invalid torrent id format' });
      }

      if (!seedManager.isRunning()) {
        return reply.status(400).send({ error: 'Engine is not running' });
      }

      const ok = await seedManager.forceAnnounce(id);
      if (!ok) {
        return reply.status(404).send({ error: 'Torrent not found or not active' });
      }

      return { success: true };
    }
  );
}
