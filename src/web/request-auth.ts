import type { IncomingHttpHeaders } from 'node:http';
import { verifyBasicAuth, type AuthConfig } from './auth.js';
import { readCookie } from './cookies.js';
import { isSameOrigin } from './request-origin.js';
import { SESSION_COOKIE, type SessionSigner } from './session.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function hasValidSession(headers: IncomingHttpHeaders, sessions: SessionSigner): boolean {
  return sessions.verify(readCookie(headers.cookie, SESSION_COOKIE));
}

export function isRequestAuthenticated(
  headers: IncomingHttpHeaders,
  method: string,
  authConfig: AuthConfig,
  sessions: SessionSigner
): boolean {
  if (!authConfig.enabled) return true;
  if (headers.authorization) return verifyBasicAuth(headers.authorization, authConfig);
  if (!hasValidSession(headers, sessions)) return false;
  return SAFE_METHODS.has(method.toUpperCase()) || isSameOrigin(headers);
}

export function wantsBasicChallenge(headers: IncomingHttpHeaders): boolean {
  const mode = headers['sec-fetch-mode'];
  return mode === undefined || mode === 'navigate';
}
