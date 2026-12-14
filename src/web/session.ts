import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'seedr_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface IssuedSession {
  token: string;
  maxAgeSeconds: number;
}

export class SessionSigner {
  constructor(
    private readonly key: Buffer = randomBytes(32),
    private readonly ttlMs: number = SESSION_TTL_MS
  ) {}

  issue(now = Date.now()): IssuedSession {
    const expiresAt = String(now + this.ttlMs);
    return { token: `${expiresAt}.${this.sign(expiresAt)}`, maxAgeSeconds: Math.floor(this.ttlMs / 1000) };
  }

  verify(token: string | undefined, now = Date.now()): boolean {
    if (!token) return false;
    const [expiresAt, signature, ...rest] = token.split('.');
    if (!expiresAt || !signature || rest.length > 0 || !/^\d+$/.test(expiresAt)) return false;

    const expected = Buffer.from(this.sign(expiresAt));
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
    return Number(expiresAt) > now;
  }

  private sign(expiresAt: string): string {
    return createHmac('sha256', this.key).update(`session.${expiresAt}`).digest('base64url');
  }
}
