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

  describe('login sessions', () => {
    async function startWithAuth() {
      process.env['USERNAME'] = 'admin';
      process.env['PASSWORD'] = 'secret';
      process.env['WEB_PORT'] = '0';
      const { startWebServer } = await import('@src/web/server.js');
      return startWebServer(createMockSeedManager({ isRunning: vi.fn(() => false) }), { uiDir });
    }

    function login(server: any, password: string) {
      return server.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'admin', password } });
    }

    it('serves the UI shell without credentials so the login page can load', async () => {
      const { server, io } = await startWithAuth();

      const res = await server.inject({ method: 'GET', url: '/' });
      expect(res.statusCode).toBe(200);
      expect(res.body).toContain('seedr-spa');

      io.close();
      await server.close();
    });

    it('omits the basic challenge for fetches from the UI', async () => {
      const { server, io } = await startWithAuth();

      const fromUi = await server.inject({ method: 'GET', url: '/api/version', headers: { 'sec-fetch-mode': 'cors' } });
      expect(fromUi.statusCode).toBe(401);
      expect(fromUi.headers['www-authenticate']).toBeUndefined();

      const fromScript = await server.inject({ method: 'GET', url: '/api/version' });
      expect(fromScript.headers['www-authenticate']).toBe('Basic realm="Seedr"');

      io.close();
      await server.close();
    });

    it('issues a session cookie that unlocks the API and reports the session', async () => {
      const { server, io } = await startWithAuth();

      const before = await server.inject({ method: 'GET', url: '/api/auth/session' });
      expect(before.json()).toEqual({ enabled: true, authenticated: false });

      const res = await login(server, 'secret');
      expect(res.statusCode).toBe(200);
      const setCookie = String(res.headers['set-cookie']);
      expect(setCookie).toMatch(/^seedr_session=[^;]+; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Strict$/);
      const cookie = setCookie.split(';')[0]!;

      const session = await server.inject({ method: 'GET', url: '/api/auth/session', headers: { cookie } });
      expect(session.json()).toEqual({ enabled: true, authenticated: true });

      const version = await server.inject({ method: 'GET', url: '/api/version', headers: { cookie } });
      expect(version.statusCode).toBe(200);

      const crossOrigin = await server.inject({
        method: 'POST',
        url: '/api/control/start',
        headers: { cookie, origin: 'http://evil.example' },
      });
      expect(crossOrigin.statusCode).toBe(401);

      const logout = await server.inject({ method: 'POST', url: '/api/auth/logout', headers: { cookie } });
      expect(logout.statusCode).toBe(204);
      expect(String(logout.headers['set-cookie'])).toContain('seedr_session=; Path=/; Max-Age=0');

      io.close();
      await server.close();
    });

    it('rejects wrong passwords and throttles repeated failures', async () => {
      const { server, io } = await startWithAuth();

      const wrong = await login(server, 'nope');
      expect(wrong.statusCode).toBe(401);
      expect(wrong.headers['set-cookie']).toBeUndefined();

      for (let i = 0; i < 4; i++) await login(server, 'nope');

      const throttled = await login(server, 'secret');
      expect(throttled.statusCode).toBe(429);
      expect(Number(throttled.headers['retry-after'])).toBeGreaterThan(0);

      io.close();
      await server.close();
    });

    it('rejects malformed login bodies and cross origin logins', async () => {
      const { server, io } = await startWithAuth();

      const malformed = await server.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'admin' } });
      expect(malformed.statusCode).toBe(400);

      const crossOrigin = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { origin: 'http://evil.example' },
        payload: { username: 'admin', password: 'secret' },
      });
      expect(crossOrigin.statusCode).toBe(403);

      io.close();
      await server.close();
    });
  });

  it('reports an open session when authentication is disabled', async () => {
    process.env['WEB_PORT'] = '0';

    const { startWebServer } = await import('@src/web/server.js');
    const { server, io } = await startWebServer(createMockSeedManager({ isRunning: vi.fn(() => false) }), { uiDir });

    const res = await server.inject({ method: 'GET', url: '/api/auth/session' });
    expect(res.json()).toEqual({ enabled: false, authenticated: true });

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
