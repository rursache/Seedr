import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fullConfig, useTempConfigEnv } from '@tests/helpers/config-env.js';

const env = useTempConfigEnv('config-store');

const { loadConfig, saveConfig } = await import('@src/config/config-store.js');

describe('loadConfig', () => {
  it('should create default config when none exists', () => {
    const config = loadConfig();

    expect(config.port).toBe(49152);
    expect(config.minUploadRate).toBe(100);
    expect(config.maxUploadRate).toBe(500);
    expect(config.simultaneousSeed).toBe(-1);
    expect(config.seedRotationInterval).toBe(15);
    expect(config.keepTorrentWithZeroLeechers).toBe(true);
    expect(config.skipIfNoPeers).toBe(true);
    expect(config.minLeechers).toBe(1);
    expect(config.minSeeders).toBe(1);
    expect(config.minRatioTarget).toBe(-1);
    expect(config.maxRatioTarget).toBe(-1);
    expect(config.showFileName).toBe(true);
  });

  it('should write the default config to disk', () => {
    loadConfig();
    const raw = env.readConfig();
    expect(raw.port).toBe(49152);
    expect(raw.seedRotationInterval).toBe(15);
    expect(raw.showFileName).toBe(true);
  });

  it('should load existing valid config', () => {
    env.writeConfig(fullConfig());

    const config = loadConfig();
    expect(config.port).toBe(12345);
    expect(config.minUploadRate).toBe(50);
    expect(config.maxUploadRate).toBe(200);
    expect(config.simultaneousSeed).toBe(5);
    expect(config.seedRotationInterval).toBe(10);
    expect(config.keepTorrentWithZeroLeechers).toBe(false);
    expect(config.minLeechers).toBe(2);
    expect(config.minSeeders).toBe(1);
    expect(config.minRatioTarget).toBe(1.5);
    expect(config.maxRatioTarget).toBe(2.5);
    expect(config.showFileName).toBe(false);
  });

  it('should apply defaults for missing fields while keeping valid ones', () => {
    env.writeConfig({ client: 'custom.client', port: 9999 });

    const config = loadConfig();
    expect(config.client).toBe('custom.client');
    expect(config.port).toBe(9999);
    expect(config.minUploadRate).toBe(100);
    expect(config.maxUploadRate).toBe(500);
    expect(config.simultaneousSeed).toBe(-1);
    expect(config.seedRotationInterval).toBe(15);
    expect(config.showFileName).toBe(true);
  });

  it('should repair only invalid fields and keep valid ones', () => {
    env.writeConfig({
      client: 'my-client.client',
      port: 'not-a-number',
      minUploadRate: 200,
      maxUploadRate: -5,
      simultaneousSeed: 3,
      seedRotationInterval: 0,
      minLeechers: 4,
    });

    const config = loadConfig();
    expect(config.client).toBe('my-client.client');
    expect(config.minUploadRate).toBe(200);
    expect(config.simultaneousSeed).toBe(3);
    expect(config.minLeechers).toBe(4);
    expect(config.port).toBe(49152);
    expect(config.maxUploadRate).toBe(500);
    expect(config.seedRotationInterval).toBe(15);
  });

  it('should turn a legacy single ratio target into a fixed range and save it', () => {
    const legacy: Record<string, unknown> = fullConfig({ uploadRatioTarget: 2 });
    delete legacy.minRatioTarget;
    delete legacy.maxRatioTarget;
    env.writeConfig(legacy);

    const config = loadConfig();
    expect(config.minRatioTarget).toBe(2);
    expect(config.maxRatioTarget).toBe(2);
    const raw = env.readConfig();
    expect(raw.minRatioTarget).toBe(2);
    expect(raw.uploadRatioTarget).toBeUndefined();
  });

  it('should reset an inverted ratio range to unlimited', () => {
    env.writeConfig(fullConfig({ minRatioTarget: 3, maxRatioTarget: 1, port: 2222 }));

    const config = loadConfig();
    expect(config.minRatioTarget).toBe(-1);
    expect(config.maxRatioTarget).toBe(-1);
    expect(config.port).toBe(2222);
  });

  it('should save repaired config back to disk', () => {
    env.writeConfig({ client: 'keep-me.client', port: -1 });

    loadConfig();
    const raw = env.readConfig();
    expect(raw.client).toBe('keep-me.client');
    expect(raw.port).toBe(49152);
    expect(raw.seedRotationInterval).toBe(15);
  });

  it('should repair port=0 to default', () => {
    env.writeConfig(fullConfig({ port: 0 }));
    const config = loadConfig();
    expect(config.port).toBe(49152);
  });

  it('should repair port > 65535', () => {
    env.writeConfig(fullConfig({ port: 99999 }));
    const config = loadConfig();
    expect(config.port).toBe(49152);
  });

  it('should repair simultaneousSeed=0', () => {
    env.writeConfig(fullConfig({ simultaneousSeed: 0 }));
    const config = loadConfig();
    expect(config.simultaneousSeed).toBe(-1);
  });

  it('should repair seedRotationInterval=0', () => {
    env.writeConfig(fullConfig({ seedRotationInterval: 0 }));
    const config = loadConfig();
    expect(config.seedRotationInterval).toBe(15);
  });

  it('should repair seedRotationInterval > 999999', () => {
    env.writeConfig(fullConfig({ seedRotationInterval: 1000000 }));
    const config = loadConfig();
    expect(config.seedRotationInterval).toBe(15);
  });

  it('should repair negative minLeechers', () => {
    env.writeConfig(fullConfig({ minLeechers: -1 }));
    const config = loadConfig();
    expect(config.minLeechers).toBe(1);
  });

  it('should repair non-boolean showFileName', () => {
    env.writeConfig(fullConfig({ showFileName: 'yes' }));
    const config = loadConfig();
    expect(config.showFileName).toBe(true);
  });

  it('should keep a valid theme id', () => {
    env.writeConfig(fullConfig({ theme: 'daylight' }));
    expect(loadConfig().theme).toBe('daylight');
  });

  it('should repair a theme id that is not a slug', () => {
    env.writeConfig(fullConfig({ theme: 'Not A Slug!' }));
    expect(loadConfig().theme).toBe('midnight');
  });

  it('should repair a non-string theme', () => {
    env.writeConfig(fullConfig({ theme: 42 }));
    expect(loadConfig().theme).toBe('midnight');
  });

  it('should fall back to full defaults on malformed JSON', () => {
    writeFileSync(join(env.dataDir, 'config.json'), 'this is not json{{{');
    expect(() => loadConfig()).not.toThrow();
    const config = loadConfig();
    expect(config.port).toBe(49152);
  });

  it('should fall back to full defaults on non-object JSON', () => {
    env.writeConfig([1, 2, 3]);
    const config = loadConfig();
    expect(config.port).toBe(49152);
  });

  it('should fall back to full defaults on null JSON', () => {
    env.writeConfig(null);
    const config = loadConfig();
    expect(config.port).toBe(49152);
  });

  it('should strip unknown keys during repair', () => {
    env.writeConfig(fullConfig({ unknownKey: 'hello', anotherBad: 42 }));
    const config = loadConfig();
    expect(config).not.toHaveProperty('unknownKey');
    expect(config).not.toHaveProperty('anotherBad');
  });
});

describe('saveConfig', () => {
  it('should persist config to disk', () => {
    const config = fullConfig();
    saveConfig(config);

    const raw = env.readConfig();
    expect(raw.port).toBe(12345);
    expect(raw.client).toBe('test-client.client');
    expect(raw.seedRotationInterval).toBe(10);
    expect(raw.showFileName).toBe(false);
  });

  it('should roundtrip through save and load', () => {
    const config = fullConfig();
    saveConfig(config);
    const loaded = loadConfig();
    expect(loaded).toEqual(config);
  });
});

