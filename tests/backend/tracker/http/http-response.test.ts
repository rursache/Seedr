import { describe, expect, it } from 'vitest';
import bencode from 'bencode';
import { decodeAnnounceResponse } from '@src/tracker/http/http-response.js';

const encode = (value: unknown) => Buffer.from(bencode.encode(value));

describe('decodeAnnounceResponse', () => {
  it('exposes min interval alongside the regular interval', () => {
    const result = decodeAnnounceResponse(
      encode({ interval: 1800, 'min interval': 900, complete: 3, incomplete: 1 })
    );

    expect(result.interval).toBe(1800);
    expect(result.minInterval).toBe(900);
  });

  it('falls back to defaults when the tracker omits optional fields', () => {
    expect(decodeAnnounceResponse(encode({}))).toEqual({
      interval: 1800,
      minInterval: undefined,
      seeders: 0,
      leechers: 0,
      peers: [],
      warningMessage: undefined,
    });
  });

  it('returns the failure reason as text and ignores the rest of the payload', () => {
    const result = decodeAnnounceResponse(
      encode({ 'failure reason': 'Unregistered torrent', interval: 60, complete: 9, incomplete: 9 })
    );

    expect(result).toEqual({
      interval: 1800,
      seeders: 0,
      leechers: 0,
      peers: [],
      failureReason: 'Unregistered torrent',
    });
  });

  it.each([
    ['i42e', 'integer response'],
    ['4:spam', 'string response'],
  ])('rejects a bencoded %s payload with a descriptive error', (body, kind) => {
    expect(() => decodeAnnounceResponse(Buffer.from(body))).toThrow(
      `Invalid HTTP tracker response: expected bencoded dictionary, got ${kind}`
    );
  });
});
