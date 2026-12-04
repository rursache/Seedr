import { describe, it, expect, vi } from 'vitest';
import { getSlotOccupyingTorrents } from '@src/engine/slot-manager.js';
import type { AppConfig } from '@src/types/index.js';
import * as configStore from '@src/config/config-store.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const BASE_CONFIG: Partial<AppConfig> = { port: 0, seedRotationInterval: -1, minLeechers: 0, minSeeders: 0 };
const createManager = (overrides: Partial<AppConfig> = {}) =>
  createTestManager({ ...BASE_CONFIG, ...overrides }, { port: 51413 });

describe('SeedManager active slot handling', () => {
  it('treats completed active torrents as free slots and releases finished ones during rebalance', () => {
    const manager = createManager({ simultaneousSeed: 1 });
    const completed = makeManagedTorrent('a', { active: true, completed: true, seeding: false });
    const queued = makeManagedTorrent('b', { active: false, completed: false, seeding: false });

    manager.torrents.set(completed.seedState.infoHash, completed);
    manager.torrents.set(queued.seedState.infoHash, queued);

    manager.rebalanceActiveTorrents();

    expect(completed.active).toBe(false);
    expect(queued.active).toBe(true);
    expect(getSlotOccupyingTorrents(manager)).toEqual([[queued.seedState.infoHash, queued]]);
  });

  it('promotes the next queued torrent when an active slot is removed while stopped', async () => {
    const manager = createManager({ simultaneousSeed: 1 });
    const active = makeManagedTorrent('c', { active: true, completed: false });
    const queued = makeManagedTorrent('d', { active: false, completed: false });

    manager.torrents.set(active.seedState.infoHash, active);
    manager.torrents.set(queued.seedState.infoHash, queued);

    await manager.removeTorrent(active.seedState.infoHash);

    expect(manager.torrents.has(active.seedState.infoHash)).toBe(false);
    expect(queued.active).toBe(true);
  });

  it('rebalances slot assignment before start scheduling begins', async () => {
    const manager = createManager({ simultaneousSeed: 1, minRatioTarget: 1, maxRatioTarget: 1 });
    const completed = makeManagedTorrent('e', {
      active: true,
      completed: false,
      seeding: true,
      seedState: {
        ...makeManagedTorrent('e').seedState,
        uploaded: 1000,
      },
    });
    const queued = makeManagedTorrent('f', { active: false, completed: false, seeding: false });

    manager.torrents.set(completed.seedState.infoHash, completed);
    manager.torrents.set(queued.seedState.infoHash, queued);

    await manager.start();

    expect(completed.completed).toBe(true);
    expect(queued.active).toBe(true);
    expect(manager.scheduler.schedule).toHaveBeenCalledWith(queued.seedState.infoHash, 0);

    manager.pollTimer.stop();
    manager.stateSaveTimer.stop();
    manager.rotationTimer.stop();
    manager.running = false;
  });

  it('reactivates previously completed torrents when the ratio target is raised', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createManager({ simultaneousSeed: -1, minRatioTarget: 1, maxRatioTarget: 1 });
    const resumed = makeManagedTorrent('g', {
      active: false,
      completed: true,
      seeding: false,
      seedState: {
        ...makeManagedTorrent('g').seedState,
        uploaded: 1000,
      },
    });

    manager.torrents.set(resumed.seedState.infoHash, resumed);

    await manager.updateConfig({ minRatioTarget: 2, maxRatioTarget: 2 });

    expect(resumed.completed).toBe(false);
    expect(resumed.active).toBe(true);

    saveSpy.mockRestore();
  });

  it('marks newly qualifying torrents completed when the ratio target is lowered and frees the slot', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createManager({ simultaneousSeed: 1, minRatioTarget: 2, maxRatioTarget: 2 });
    const current = makeManagedTorrent('h', {
      active: true,
      completed: false,
      seeding: true,
      seedState: {
        ...makeManagedTorrent('h').seedState,
        uploaded: 1000,
      },
    });
    const queued = makeManagedTorrent('i', { active: false, completed: false, seeding: false });

    manager.torrents.set(current.seedState.infoHash, current);
    manager.torrents.set(queued.seedState.infoHash, queued);

    await manager.updateConfig({ minRatioTarget: 1, maxRatioTarget: 1 });

    expect(current.completed).toBe(true);
    expect(queued.active).toBe(true);
    expect(getSlotOccupyingTorrents(manager)).toEqual([[queued.seedState.infoHash, queued]]);

    saveSpy.mockRestore();
  });

  it('rejects an inverted ratio range and leaves the config and torrents untouched', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createManager({ minRatioTarget: 2, maxRatioTarget: 2 });

    await expect(manager.updateConfig({ minRatioTarget: 3, maxRatioTarget: 1 })).rejects.toThrow(
      'Min ratio target is higher than max'
    );

    expect(manager.config.minRatioTarget).toBe(2);
    expect(manager.config.maxRatioTarget).toBe(2);
    expect(saveSpy).not.toHaveBeenCalled();
    saveSpy.mockRestore();
  });
});
