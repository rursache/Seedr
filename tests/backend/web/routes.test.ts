import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyMultipart from '@fastify/multipart';
import { registerTorrentRoutes } from '@src/web/routes/torrent-routes.js';
import { registerControlRoutes } from '@src/web/routes/control-routes.js';
import { registerConfigRoutes } from '@src/web/routes/config-routes.js';
import { verifyBasicAuth, type AuthConfig } from '@src/web/auth.js';
import { createMockSeedManager } from '@tests/helpers/web.js';

describe('Torrent Routes', () => {
  let server: FastifyInstance;
  let mockSM: ReturnType<typeof createMockSeedManager>;

  beforeEach(async () => {
    server = Fastify();
    await server.register(fastifyMultipart);
    mockSM = createMockSeedManager();
    registerTorrentRoutes(server, mockSM);
    await server.ready();
  });

  afterEach(async () => {
    await server.close();
  });

  it('GET /api/torrents returns torrent list', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/torrents' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveLength(1);
    expect(body[0].name).toBe('test-torrent');
  });

  it('DELETE /api/torrents/:infoHash rejects invalid hash format', async () => {
    const res = await server.inject({
      method: 'DELETE',
      url: '/api/torrents/not-a-valid-hash',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/Invalid infoHash/);
  });

  it('DELETE /api/torrents/:infoHash removes a torrent and its file', async () => {
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const res = await server.inject({
      method: 'DELETE',
      url: `/api/torrents/${hash}`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().success).toBe(true);
    expect(mockSM.removeTorrent).toHaveBeenCalledWith(hash, true);
  });

  it('DELETE /api/torrents/:infoHash reports a file that could not be deleted', async () => {
    mockSM.removeTorrent.mockRejectedValueOnce(
      Object.assign(new Error('EACCES'), { code: 'EACCES' })
    );
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const res = await server.inject({
      method: 'DELETE',
      url: `/api/torrents/${hash}`,
    });
    expect(res.statusCode).toBe(500);
    expect(res.json().error).toMatch(/could not delete/i);
  });

  it('DELETE /api/torrents/:infoHash returns 404 for unknown hash', async () => {
    mockSM.getTorrentList.mockReturnValueOnce([]);
    const hash = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    const res = await server.inject({
      method: 'DELETE',
      url: `/api/torrents/${hash}`,
    });
    expect(res.statusCode).toBe(404);
  });

  it('POST /api/torrents/:infoHash/announce rejects invalid hash format', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/torrents/xyz/announce',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/Invalid infoHash/);
  });

  it('POST /api/torrents/:infoHash/announce forces announce', async () => {
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const res = await server.inject({
      method: 'POST',
      url: `/api/torrents/${hash}/announce`,
    });
    expect(res.statusCode).toBe(200);
    expect(mockSM.forceAnnounce).toHaveBeenCalledWith(hash);
  });

  it('PUT /api/torrents/:infoHash/ratio-target sets or clears a per torrent goal', async () => {
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const url = `/api/torrents/${hash}/ratio-target`;

    expect((await server.inject({ method: 'PUT', url, payload: { ratioTarget: 2.5 } })).statusCode).toBe(200);
    expect(mockSM.setTorrentRatioTarget).toHaveBeenLastCalledWith(hash, 2.5);

    expect((await server.inject({ method: 'PUT', url, payload: { ratioTarget: null } })).statusCode).toBe(200);
    expect(mockSM.setTorrentRatioTarget).toHaveBeenLastCalledWith(hash, null);
  });

  it('PUT /api/torrents/:infoHash/ratio-target rejects invalid targets and unknown torrents', async () => {
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const url = `/api/torrents/${hash}/ratio-target`;

    for (const ratioTarget of [0, -2, 'two']) {
      const res = await server.inject({ method: 'PUT', url, payload: { ratioTarget } });
      expect(res.statusCode).toBe(400);
    }
    expect((await server.inject({ method: 'PUT', url, payload: {} })).statusCode).toBe(400);
    expect(mockSM.setTorrentRatioTarget).not.toHaveBeenCalled();

    mockSM.setTorrentRatioTarget.mockReturnValueOnce(false);
    expect((await server.inject({ method: 'PUT', url, payload: { ratioTarget: 2 } })).statusCode).toBe(404);
  });

  it('PUT /api/torrents/:infoHash/seed-time sets, disables or clears a per torrent seed time', async () => {
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const url = `/api/torrents/${hash}/seed-time`;

    for (const seedTime of [72, -1, null]) {
      expect((await server.inject({ method: 'PUT', url, payload: { seedTime } })).statusCode).toBe(200);
      expect(mockSM.setTorrentSeedTime).toHaveBeenLastCalledWith(hash, seedTime);
    }
  });

  it('PUT /api/torrents/:infoHash/seed-time rejects invalid hours and unknown torrents', async () => {
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const url = `/api/torrents/${hash}/seed-time`;

    for (const seedTime of [0, -2, 'ten']) {
      expect((await server.inject({ method: 'PUT', url, payload: { seedTime } })).statusCode).toBe(400);
    }
    expect((await server.inject({ method: 'PUT', url, payload: {} })).statusCode).toBe(400);
    expect(mockSM.setTorrentSeedTime).not.toHaveBeenCalled();

    mockSM.setTorrentSeedTime.mockReturnValueOnce(false);
    expect((await server.inject({ method: 'PUT', url, payload: { seedTime: 5 } })).statusCode).toBe(404);
  });

  it('PUT /api/torrents/:infoHash/privacy accepts private, public or null and rejects the rest', async () => {
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const url = `/api/torrents/${hash}/privacy`;

    for (const privacy of ['private', 'public', null]) {
      expect((await server.inject({ method: 'PUT', url, payload: { privacy } })).statusCode).toBe(200);
      expect(mockSM.setTorrentPrivacy).toHaveBeenLastCalledWith(hash, privacy);
    }
    for (const payload of [{ privacy: 'secret' }, {}]) {
      expect((await server.inject({ method: 'PUT', url, payload })).statusCode).toBe(400);
    }

    mockSM.setTorrentPrivacy.mockReturnValueOnce(false);
    expect((await server.inject({ method: 'PUT', url, payload: { privacy: null } })).statusCode).toBe(404);
  });

  it('POST /api/torrents/:infoHash/announce returns 400 when engine not running', async () => {
    mockSM.isRunning.mockReturnValueOnce(false);
    const hash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
    const res = await server.inject({
      method: 'POST',
      url: `/api/torrents/${hash}/announce`,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/not running/);
  });
});

describe('Control Routes', () => {
  let server: FastifyInstance;
  let mockSM: ReturnType<typeof createMockSeedManager>;

  beforeEach(async () => {
    server = Fastify();
    mockSM = createMockSeedManager();
    registerControlRoutes(server, mockSM);
    await server.ready();
  });

  afterEach(async () => {
    await server.close();
  });

  it('POST /api/control/start starts seeding', async () => {
    mockSM.isRunning.mockReturnValueOnce(false);
    const res = await server.inject({ method: 'POST', url: '/api/control/start' });
    expect(res.statusCode).toBe(200);
    expect(res.json().running).toBe(true);
    expect(mockSM.start).toHaveBeenCalled();
  });

  it('POST /api/control/start does not restart if already running', async () => {
    mockSM.isRunning.mockReturnValueOnce(true);
    const res = await server.inject({ method: 'POST', url: '/api/control/start' });
    expect(res.statusCode).toBe(200);
    expect(mockSM.start).not.toHaveBeenCalled();
  });

  it('POST /api/control/stop stops seeding', async () => {
    mockSM.isRunning.mockReturnValueOnce(true);
    const res = await server.inject({ method: 'POST', url: '/api/control/stop' });
    expect(res.statusCode).toBe(200);
    expect(res.json().running).toBe(false);
    expect(mockSM.stop).toHaveBeenCalled();
  });

  it('GET /api/control/status returns status', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/control/status' });
    expect(res.statusCode).toBe(200);
    expect(res.json().running).toBe(true);
  });

  it('POST /api/control/port-check returns 400 when not running', async () => {
    mockSM.isRunning.mockReturnValueOnce(false);
    const res = await server.inject({ method: 'POST', url: '/api/control/port-check' });
    expect(res.statusCode).toBe(400);
  });
});

describe('Config Routes', () => {
  let server: FastifyInstance;
  let mockSM: ReturnType<typeof createMockSeedManager>;

  beforeEach(async () => {
    server = Fastify();
    mockSM = createMockSeedManager();
    registerConfigRoutes(server, mockSM);
    await server.ready();
  });

  afterEach(async () => {
    await server.close();
  });

  it('GET /api/config returns config', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/config' });
    expect(res.statusCode).toBe(200);
    expect(res.json().client).toBe('test');
  });

  it('GET /api/config/clients returns client list', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/config/clients' });
    expect(res.statusCode).toBe(200);
    const clients = res.json();
    expect(clients).toContain('qbittorrent-5.1.0');
  });
});

describe('verifyBasicAuth', () => {
  const config: AuthConfig = { enabled: true, username: 'admin', password: 'secret' };

  it('should pass when auth is disabled', () => {
    expect(verifyBasicAuth(undefined, { enabled: false, username: '', password: '' })).toBe(true);
  });

  it('should reject when no header is provided', () => {
    expect(verifyBasicAuth(undefined, config)).toBe(false);
  });

  it('should reject non-Basic auth', () => {
    expect(verifyBasicAuth('Bearer token123', config)).toBe(false);
  });

  it('should accept valid credentials', () => {
    const encoded = Buffer.from('admin:secret').toString('base64');
    expect(verifyBasicAuth(`Basic ${encoded}`, config)).toBe(true);
  });

  it('should reject wrong username', () => {
    const encoded = Buffer.from('wrong:secret').toString('base64');
    expect(verifyBasicAuth(`Basic ${encoded}`, config)).toBe(false);
  });

  it('should reject wrong password', () => {
    const encoded = Buffer.from('admin:wrong').toString('base64');
    expect(verifyBasicAuth(`Basic ${encoded}`, config)).toBe(false);
  });

  it('should reject malformed base64', () => {
    expect(verifyBasicAuth('Basic !!!invalid!!!', config)).toBe(false);
  });
});
