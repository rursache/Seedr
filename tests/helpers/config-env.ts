import { afterEach, beforeEach } from 'vitest';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export interface ConfigEnv {
  dataDir: string;
  clientsDir: string;
  torrentsDir: string;
  writeConfig(data: unknown): void;
  readConfig(): Record<string, unknown>;
}

export function useTempConfigEnv(name: string): ConfigEnv {
  const dataDir = join(tmpdir(), `seedr-${name}-${process.pid}-${Date.now()}`);
  const clientsDir = join(dataDir, 'clients');
  const torrentsDir = join(dataDir, 'torrents');

  process.env['DATA_DIR'] = dataDir;
  process.env['CLIENTS_DIR'] = clientsDir;
  process.env['TORRENTS_DIR'] = torrentsDir;

  beforeEach(() => {
    rmSync(dataDir, { recursive: true, force: true });
    mkdirSync(clientsDir, { recursive: true });
    mkdirSync(torrentsDir, { recursive: true });
  });

  afterEach(() => {
    if (existsSync(dataDir)) rmSync(dataDir, { recursive: true });
  });

  return {
    dataDir,
    clientsDir,
    torrentsDir,
    writeConfig: (data) => writeFileSync(join(dataDir, 'config.json'), JSON.stringify(data)),
    readConfig: () => JSON.parse(readFileSync(join(dataDir, 'config.json'), 'utf-8')),
  };
}

export function fullConfig(overrides: Record<string, unknown> = {}) {
  return {
    client: 'test-client.client',
    port: 12345,
    minUploadRate: 50,
    maxUploadRate: 200,
    simultaneousSeed: 5,
    seedRotationInterval: 10,
    keepTorrentWithZeroLeechers: false,
    skipIfNoPeers: false,
    minLeechers: 2,
    minSeeders: 1,
    minRatioTarget: 1.5,
    maxRatioTarget: 2.5,
    minSeedTime: 72,
    maxSeedTime: 168,
    deleteCompletedAfterDays: 3,
    privateTrackers: ['tracker.example.org'],
    publicTrackers: [],
    seedPrivateTorrents: true,
    seedPublicTorrents: false,
    showFileName: false,
    theme: 'midnight',
    colorStyle: 'dark' as const,
    ...overrides,
  };
}
