import { vi } from 'vitest';
import { SeedManager } from '@src/engine/seed-manager.js';
import type { AppConfig, ClientProfile } from '@src/types/index.js';
import { makeConfig } from './fixtures.js';

export interface TestManagerOptions {
  profile?: ClientProfile;
  port?: number;
}

export function createTestManager(config: Partial<AppConfig> = {}, options: TestManagerOptions = {}) {
  const manager = new SeedManager(true) as any;
  manager.config = makeConfig(config);
  manager.state = { torrents: {}, lastSaved: 0 };
  manager.profile = options.profile ?? ({} as ClientProfile);
  manager.torrents = new Map();
  manager.emulatorStates = new Map();
  manager.announceLocks = new Map();
  manager.activatedAt = new Map();
  manager.bandwidth = {
    registerTorrent: vi.fn(),
    updateTorrent: vi.fn(),
    updateRates: vi.fn(),
    removeTorrent: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    getAccumulated: vi.fn(() => 0),
    getActualTorrentRate: vi.fn(() => 0),
    getGlobalRate: vi.fn(() => 0),
    getActualRate: vi.fn(() => 0),
  };
  manager.scheduler = {
    schedule: vi.fn(),
    remove: vi.fn(),
    clear: vi.fn(),
  };
  manager.connection = {
    start: vi.fn(async () => {}),
    setContext: vi.fn(),
    stop: vi.fn(async () => {}),
    port: options.port ?? manager.config.port,
    externalIp: null,
    externalIpv6: null,
  };
  manager.runPortCheck = vi.fn();
  return manager;
}
