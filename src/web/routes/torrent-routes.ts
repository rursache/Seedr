import type { FastifyInstance } from 'fastify';
import { writeFileSync, unlinkSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { TORRENTS_DIR } from '../../config/paths.js';
import type { SeedManager } from '../../engine/seed-manager.js';
import { isValidRatioOverride } from '../../engine/ratio-target.js';
import { isValidSeedTimeOverride } from '../../engine/seed-time-target.js';

const INFO_HASH_RE = /^[0-9a-f]{40}$/i;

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
    const safeFilename = basename(data.filename);

    if (!safeFilename.endsWith('.torrent')) {
      return reply.status(400).send({ error: 'File must be a .torrent' });
    }

    const filePath = resolve(TORRENTS_DIR, safeFilename);
    if (!filePath.startsWith(resolve(TORRENTS_DIR))) {
      return reply.status(400).send({ error: 'Invalid filename' });
    }

    writeFileSync(filePath, buffer);

    const added = seedManager.addTorrent(filePath);
    if (!added) {
      try { unlinkSync(filePath); } catch {}
      return reply.status(409).send({ error: 'Torrent already loaded or invalid' });
    }

    return { success: true, filename: safeFilename };
  });

  server.delete<{ Params: { infoHash: string } }>(
    '/api/torrents/:infoHash',
    async (request, reply) => {
      const { infoHash } = request.params;
      if (!INFO_HASH_RE.test(infoHash)) {
        return reply.status(400).send({ error: 'Invalid infoHash format' });
      }
      const torrents = seedManager.getTorrentList();
      const torrent = torrents.find((t) => t.infoHash === infoHash);

      if (!torrent) {
        return reply.status(404).send({ error: 'Torrent not found' });
      }

      try {
        await seedManager.removeTorrent(infoHash, true);
      } catch {
        return reply
          .status(500)
          .send({ error: 'Could not delete the .torrent file, so the torrent was left loaded' });
      }

      return { success: true };
    }
  );

  server.put<{ Params: { infoHash: string }; Body: { ratioTarget?: unknown } }>(
    '/api/torrents/:infoHash/ratio-target',
    async (request, reply) => {
      const { infoHash } = request.params;
      if (!INFO_HASH_RE.test(infoHash)) {
        return reply.status(400).send({ error: 'Invalid infoHash format' });
      }

      const target = request.body?.ratioTarget;
      if (target !== null && (typeof target !== 'number' || !isValidRatioOverride(target))) {
        return reply
          .status(400)
          .send({ error: 'ratioTarget must be null, -1 (unlimited) or a positive number' });
      }

      if (!seedManager.setTorrentRatioTarget(infoHash, target)) {
        return reply.status(404).send({ error: 'Torrent not found' });
      }

      return { success: true };
    }
  );

  server.put<{ Params: { infoHash: string }; Body: { seedTime?: unknown } }>(
    '/api/torrents/:infoHash/seed-time',
    async (request, reply) => {
      const { infoHash } = request.params;
      if (!INFO_HASH_RE.test(infoHash)) {
        return reply.status(400).send({ error: 'Invalid infoHash format' });
      }

      const hours = request.body?.seedTime;
      if (hours !== null && (typeof hours !== 'number' || !isValidSeedTimeOverride(hours))) {
        return reply
          .status(400)
          .send({ error: 'seedTime must be null, -1 (no limit) or a positive number of hours' });
      }

      if (!seedManager.setTorrentSeedTime(infoHash, hours)) {
        return reply.status(404).send({ error: 'Torrent not found' });
      }

      return { success: true };
    }
  );

  server.put<{ Params: { infoHash: string }; Body: { privacy?: unknown } }>(
    '/api/torrents/:infoHash/privacy',
    async (request, reply) => {
      const { infoHash } = request.params;
      if (!INFO_HASH_RE.test(infoHash)) {
        return reply.status(400).send({ error: 'Invalid infoHash format' });
      }

      const privacy = request.body?.privacy;
      if (privacy !== null && privacy !== 'private' && privacy !== 'public') {
        return reply.status(400).send({ error: "privacy must be null, 'private' or 'public'" });
      }

      if (!seedManager.setTorrentPrivacy(infoHash, privacy)) {
        return reply.status(404).send({ error: 'Torrent not found' });
      }

      return { success: true };
    }
  );

  server.post<{ Params: { infoHash: string } }>(
    '/api/torrents/:infoHash/announce',
    async (request, reply) => {
      const { infoHash } = request.params;
      if (!INFO_HASH_RE.test(infoHash)) {
        return reply.status(400).send({ error: 'Invalid infoHash format' });
      }

      if (!seedManager.isRunning()) {
        return reply.status(400).send({ error: 'Engine is not running' });
      }

      const ok = await seedManager.forceAnnounce(infoHash);
      if (!ok) {
        return reply.status(404).send({ error: 'Torrent not found or not active' });
      }

      return { success: true };
    }
  );
}
