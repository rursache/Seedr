import { EventEmitter } from 'node:events';
import { vi } from 'vitest';

export function createMockSeedManager(overrides: Record<string, unknown> = {}) {
  return Object.assign(new EventEmitter(), {
    getTorrentList: vi.fn(() => [
      {
        infoHash: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
        name: 'test-torrent',
        size: 1024,
        uploaded: 512,
        active: true,
        seeding: true,
      },
    ]),
    addTorrent: vi.fn(() => true),
    removeTorrent: vi.fn(),
    forceAnnounce: vi.fn(() => true),
    setTorrentRatioTarget: vi.fn(() => true),
    setTorrentSeedTime: vi.fn(() => true),
    setTorrentPrivacy: vi.fn(() => true),
    isRunning: vi.fn(() => true),
    start: vi.fn(),
    stop: vi.fn(),
    getStatus: vi.fn(() => ({ running: true, torrents: [] })),
    getConfig: vi.fn(() => ({ client: 'test', port: 49152 })),
    updateConfig: vi.fn((cfg: unknown) => cfg),
    getClientFiles: vi.fn(() => ['qbittorrent-5.1.0', 'deluge-2.1.1']),
    runPortCheck: vi.fn(),
    eventLog: {
      list: vi.fn(() => []),
      record: vi.fn((type: string, data: unknown) => ({ id: 1, type, data, time: 0 })),
      clear: vi.fn(),
      remove: vi.fn(() => true),
    },
    ...overrides,
  }) as any;
}
