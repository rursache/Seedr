import { describe, expect, it } from 'vitest';
import { SessionSigner } from '@src/web/session.js';

describe('SessionSigner', () => {
  const key = Buffer.alloc(32, 7);

  it('verifies a token it issued until it expires', () => {
    const signer = new SessionSigner(key, 60_000);
    const { token, maxAgeSeconds } = signer.issue(1_000);

    expect(maxAgeSeconds).toBe(60);
    expect(signer.verify(token, 1_000)).toBe(true);
    expect(signer.verify(token, 60_999)).toBe(true);
    expect(signer.verify(token, 61_000)).toBe(false);
  });

  it('rejects a token whose expiry was pushed back', () => {
    const signer = new SessionSigner(key, 60_000);
    const { token } = signer.issue(1_000);
    const [, signature] = token.split('.');

    expect(signer.verify(`99999999999999.${signature}`, 2_000)).toBe(false);
  });

  it('rejects tokens from another key and malformed values', () => {
    const { token } = new SessionSigner(Buffer.alloc(32, 1)).issue();
    const signer = new SessionSigner(key);

    expect(signer.verify(token)).toBe(false);
    expect(signer.verify(undefined)).toBe(false);
    expect(signer.verify('')).toBe(false);
    expect(signer.verify('abc.def')).toBe(false);
    expect(signer.verify(`${token}.extra`)).toBe(false);
  });
});
