import { describe, expect, it } from 'vitest';
import { isRequestAuthenticated, wantsBasicChallenge } from '@src/web/request-auth.js';
import { isSameOrigin } from '@src/web/request-origin.js';
import { readCookie, serializeCookie } from '@src/web/cookies.js';
import { SessionSigner } from '@src/web/session.js';

const authConfig = { enabled: true, username: 'admin', password: 'secret' };
const basic = (credentials: string) => `Basic ${Buffer.from(credentials).toString('base64')}`;

describe('isRequestAuthenticated', () => {
  const sessions = new SessionSigner();
  const cookie = `theme=dark; seedr_session=${sessions.issue().token}`;

  it('accepts everything when authentication is disabled', () => {
    expect(isRequestAuthenticated({}, 'POST', { enabled: false, username: '', password: '' }, sessions)).toBe(true);
  });

  it('accepts valid basic credentials and rejects wrong ones even with a session', () => {
    expect(isRequestAuthenticated({ authorization: basic('admin:secret') }, 'POST', authConfig, sessions)).toBe(true);
    expect(isRequestAuthenticated({ authorization: basic('admin:nope'), cookie }, 'GET', authConfig, sessions)).toBe(false);
  });

  it('accepts a session cookie for reads and for same origin writes', () => {
    expect(isRequestAuthenticated({ cookie }, 'GET', authConfig, sessions)).toBe(true);
    expect(isRequestAuthenticated({ cookie, host: 'seedr.lan:8080' }, 'DELETE', authConfig, sessions)).toBe(true);
    expect(
      isRequestAuthenticated({ cookie, host: 'seedr.lan:8080', origin: 'http://seedr.lan:8080' }, 'POST', authConfig, sessions)
    ).toBe(true);
  });

  it('rejects cross origin writes carrying a session cookie', () => {
    expect(
      isRequestAuthenticated({ cookie, host: 'seedr.lan:8080', origin: 'http://seedr.lan:9000' }, 'POST', authConfig, sessions)
    ).toBe(false);
  });

  it('rejects requests without credentials', () => {
    expect(isRequestAuthenticated({}, 'GET', authConfig, sessions)).toBe(false);
    expect(isRequestAuthenticated({ cookie: 'seedr_session=forged.value' }, 'GET', authConfig, sessions)).toBe(false);
  });
});

describe('wantsBasicChallenge', () => {
  it('challenges API clients and navigations but not fetches from the UI', () => {
    expect(wantsBasicChallenge({})).toBe(true);
    expect(wantsBasicChallenge({ 'sec-fetch-mode': 'navigate' })).toBe(true);
    expect(wantsBasicChallenge({ 'sec-fetch-mode': 'cors' })).toBe(false);
    expect(wantsBasicChallenge({ 'sec-fetch-mode': 'same-origin' })).toBe(false);
  });
});

describe('isSameOrigin', () => {
  it('compares the origin with the host or the forwarded host', () => {
    expect(isSameOrigin({ host: 'seedr.lan:8080' })).toBe(true);
    expect(isSameOrigin({ host: 'seedr.lan:8080', origin: 'http://SEEDR.lan:8080' })).toBe(true);
    expect(isSameOrigin({ host: 'seedr:8080', 'x-forwarded-host': 'seedr.example', origin: 'https://seedr.example' })).toBe(true);
    expect(isSameOrigin({ host: 'seedr.lan:8080', origin: 'http://evil.example' })).toBe(false);
    expect(isSameOrigin({ host: 'seedr.lan:8080', origin: 'null' })).toBe(false);
  });
});

describe('cookies', () => {
  it('reads one cookie among several', () => {
    expect(readCookie('a=1; seedr_session=abc.def; b=2', 'seedr_session')).toBe('abc.def');
    expect(readCookie('a=1', 'seedr_session')).toBeUndefined();
    expect(readCookie(undefined, 'seedr_session')).toBeUndefined();
  });

  it('writes an http only strict cookie', () => {
    expect(serializeCookie('seedr_session', 'v', { maxAgeSeconds: 60, secure: false })).toBe(
      'seedr_session=v; Path=/; Max-Age=60; HttpOnly; SameSite=Strict'
    );
    expect(serializeCookie('seedr_session', 'v', { maxAgeSeconds: 60, secure: true })).toMatch(/; Secure$/);
  });
});
