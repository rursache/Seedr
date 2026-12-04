import { describe, it, expect } from 'vitest';
import { useTempConfigEnv } from '@tests/helpers/config-env.js';

const env = useTempConfigEnv('config-validation');

const { validateConfigUpdate } = await import('@src/config/config-store.js');

describe('validateConfigUpdate', () => {
  it('should accept valid partial updates', () => {
    const result = validateConfigUpdate({ port: 8080, minUploadRate: 200 });
    expect(result).toEqual({ port: 8080, minUploadRate: 200 });
  });

  it('should accept a single field update', () => {
    const result = validateConfigUpdate({ maxUploadRate: 1000 });
    expect(result).toEqual({ maxUploadRate: 1000 });
  });

  it('should accept empty object', () => {
    const result = validateConfigUpdate({});
    expect(result).toEqual({});
  });

  it('should reject port=0', () => {
    expect(() => validateConfigUpdate({ port: 0 })).toThrow();
  });

  it('should reject port > 65535', () => {
    expect(() => validateConfigUpdate({ port: 99999 })).toThrow();
  });

  it('should reject non-integer port', () => {
    expect(() => validateConfigUpdate({ port: 80.5 })).toThrow();
  });

  it('accepts -1 or any non-negative delay for deleting completed torrents', () => {
    expect(validateConfigUpdate({ deleteCompletedAfterDays: -1 })).toEqual({ deleteCompletedAfterDays: -1 });
    expect(validateConfigUpdate({ deleteCompletedAfterDays: 2.5 })).toEqual({ deleteCompletedAfterDays: 2.5 });
    expect(() => validateConfigUpdate({ deleteCompletedAfterDays: -2 })).toThrow();
  });

  it('should accept valid port', () => {
    expect(validateConfigUpdate({ port: 1 })).toEqual({ port: 1 });
    expect(validateConfigUpdate({ port: 65535 })).toEqual({ port: 65535 });
  });

  it('should reject simultaneousSeed=0', () => {
    expect(() => validateConfigUpdate({ simultaneousSeed: 0 })).toThrow('Must be -1 (unlimited) or >= 1');
  });

  it('should allow simultaneousSeed=-1', () => {
    const result = validateConfigUpdate({ simultaneousSeed: -1 });
    expect(result).toEqual({ simultaneousSeed: -1 });
  });

  it('should allow simultaneousSeed=1', () => {
    const result = validateConfigUpdate({ simultaneousSeed: 1 });
    expect(result).toEqual({ simultaneousSeed: 1 });
  });

  it('should reject simultaneousSeed < -1', () => {
    expect(() => validateConfigUpdate({ simultaneousSeed: -2 })).toThrow();
  });

  it('should reject seedRotationInterval=0', () => {
    expect(() => validateConfigUpdate({ seedRotationInterval: 0 })).toThrow();
  });

  it('should reject seedRotationInterval=-1', () => {
    expect(() => validateConfigUpdate({ seedRotationInterval: -1 })).toThrow();
  });

  it('should reject seedRotationInterval > 999999', () => {
    expect(() => validateConfigUpdate({ seedRotationInterval: 1000000 })).toThrow();
  });

  it('should accept seedRotationInterval=1', () => {
    expect(validateConfigUpdate({ seedRotationInterval: 1 })).toEqual({ seedRotationInterval: 1 });
  });

  it('should accept seedRotationInterval=999999', () => {
    expect(validateConfigUpdate({ seedRotationInterval: 999999 })).toEqual({ seedRotationInterval: 999999 });
  });

  it('should reject negative upload rates', () => {
    expect(() => validateConfigUpdate({ minUploadRate: -5 })).toThrow();
    expect(() => validateConfigUpdate({ maxUploadRate: -1 })).toThrow();
  });

  it('should accept zero upload rates', () => {
    expect(validateConfigUpdate({ minUploadRate: 0 })).toEqual({ minUploadRate: 0 });
  });

  it('should reject negative minLeechers', () => {
    expect(() => validateConfigUpdate({ minLeechers: -1 })).toThrow();
  });

  it('should reject negative minSeeders', () => {
    expect(() => validateConfigUpdate({ minSeeders: -1 })).toThrow();
  });

  it('should accept zero peer counts', () => {
    expect(validateConfigUpdate({ minLeechers: 0, minSeeders: 0 })).toEqual({ minLeechers: 0, minSeeders: 0 });
  });

  it('should reject non-boolean for boolean fields', () => {
    expect(() => validateConfigUpdate({ showFileName: 'yes' as any })).toThrow();
    expect(() => validateConfigUpdate({ keepTorrentWithZeroLeechers: 1 as any })).toThrow();
    expect(() => validateConfigUpdate({ skipIfNoPeers: 0 as any })).toThrow();
  });

  it('should accept boolean values', () => {
    expect(validateConfigUpdate({ showFileName: false })).toEqual({ showFileName: false });
    expect(validateConfigUpdate({ keepTorrentWithZeroLeechers: true })).toEqual({ keepTorrentWithZeroLeechers: true });
  });

  it('should reject invalid types', () => {
    expect(() => validateConfigUpdate({ port: 'not-a-number' })).toThrow();
  });

  it('should filter out unknown keys', () => {
    const result = validateConfigUpdate({ port: 8080, unknownKey: 'foo', anotherBad: 123 } as any);
    expect(result).toEqual({ port: 8080 });
    expect(result).not.toHaveProperty('unknownKey');
    expect(result).not.toHaveProperty('anotherBad');
  });

  it('should format multiple validation errors', () => {
    expect(() => validateConfigUpdate({ port: 'bad', minUploadRate: -5 } as any)).toThrow(/port/);
  });
});

