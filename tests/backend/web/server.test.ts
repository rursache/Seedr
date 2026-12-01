import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createMockSeedManager } from '@tests/helpers/web.js';

describe('startWebServer', () => {
  let uiDir: string;

  beforeEach(() => {
    vi.resetModules();
    uiDir = mkdtempSync(join(tmpdir(), 'seedr-ui-dist-'));
    writeFileSync(join(uiDir, 'index.html'), '<html><body>seedr-spa</body></html>');
  });

  afterEach(() => {
    delete process.env['USERNAME'];
    delete process.env['PASSWORD'];
    delete process.env['WEB_PORT'];
    rmSync(uiDir, { recursive: true, force: true });
  });

  it('enforces basic auth on API routes when credentials are configured', async () => {
    process.env['USERNAME'] = 'admin';
    process.env['PASSWORD'] = 'secret';
    process.env['WEB_PORT'] = '0';

    const { startWebServer } = await import('@src/web/server.js');
    const { server, io } = await startWebServer(createMockSeedManager({ isRunning: vi.fn(() => false) }), { uiDir });

    const unauthorized = await server.inject({ method: 'GET', url: '/api/version' });
    expect(unauthorized.statusCode).toBe(401);

    const auth = `Basic ${Buffer.from('admin:secret').toString('base64')}`;
    const authorized = await server.inject({
      method: 'GET',
      url: '/api/version',
      headers: { authorization: auth },
    });
    expect(authorized.statusCode).toBe(200);

    io.close();
    await server.close();
  });

  it('serves SPA fallback for unknown non-api routes when the UI build exists', async () => {
    process.env['WEB_PORT'] = '0';

    const { startWebServer } = await import('@src/web/server.js');
    const { server, io } = await startWebServer(createMockSeedManager({ isRunning: vi.fn(() => false) }), { uiDir });

    const res = await server.inject({ method: 'GET', url: '/dashboard' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('seedr-spa');

    io.close();
    await server.close();
  });
});
