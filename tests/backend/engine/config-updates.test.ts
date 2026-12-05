import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CLIENTS_DIR, TORRENTS_DIR } from '@src/config/paths.js';
import * as configStore from '@src/config/config-store.js';
import * as profileLoaderModule from '@src/emulation/profile-loader.js';
import * as generatorsModule from '@src/emulation/generators.js';
import * as torrentParserModule from '@src/torrents/torrent-parser.js';
import { scanTorrents } from '@src/engine/torrent-registry.js';
import type { AppConfig } from '@src/types/index.js';
import { makeConfig, makeManagedTorrent as makeTorrent, makeProfile } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const createLifecycleManager = (overrides: Partial<AppConfig> = {}) =>
  createTestManager(overrides, {
    profile: makeProfile({
      peerIdGenerator: {
        algorithm: { type: 'REGEX', pattern: '-UT0001-[A-Za-z0-9]{12}' },
        refreshOn: 'NEVER',
        shouldUrlEncode: false,
      },
    }),
  });

describe('SeedManager lifecycle and config updates', () => {
  const createdFiles: string[] = [];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    for (const file of createdFiles.splice(0)) {
      rmSync(file, { force: true });
    }
  });

  it('restarts the connection handler when port changes while running', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createLifecycleManager({ port: 49152 });
    manager.running = true;

    await manager.updateConfig({ port: 50000 });

    expect(manager.connection.stop).toHaveBeenCalledOnce();
    expect(manager.connection.start).toHaveBeenCalledWith(50000);
    expect(manager.connection.setContext).toHaveBeenCalledOnce();
    expect(manager.runPortCheck).toHaveBeenCalledOnce();
    saveSpy.mockRestore();
  });

  it('rolls back the live connection and keeps config unchanged if port restart fails', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createLifecycleManager({ port: 49152 });
    manager.running = true;
    manager.connection.start = vi
      .fn()
      .mockRejectedValueOnce(new Error('bind failed'))
      .mockResolvedValueOnce(undefined);

    await expect(manager.updateConfig({ port: 50000 })).rejects.toThrow('bind failed');

    expect(manager.config.port).toBe(49152);
    expect(manager.connection.stop).toHaveBeenCalledOnce();
    expect(manager.connection.start).toHaveBeenNthCalledWith(1, 50000);
    expect(manager.connection.start).toHaveBeenNthCalledWith(2, 49152);
    expect(manager.connection.setContext).toHaveBeenCalledOnce();
    expect(saveSpy).not.toHaveBeenCalled();
    saveSpy.mockRestore();
  });

  it('reloads the client profile and regenerates peer IDs and keys on client change', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const loadSpy = vi.spyOn(profileLoaderModule, 'loadClientProfile').mockReturnValue({
      keyGenerator: { algorithm: { type: 'HASH', length: 8 }, refreshOn: 'NEVER', keyCase: 'upper' },
      peerIdGenerator: { algorithm: { type: 'REGEX', pattern: '-TR3000-[A-Za-z0-9]{12}' }, refreshOn: 'NEVER', shouldUrlEncode: false },
      urlEncoder: { encodingExclusionPattern: '[A-Za-z0-9]', encodedHexCase: 'upper' },
      query: '',
      numwant: 200,
      numwantOnStop: 0,
      requestHeaders: [],
    } as any);
    const peerSpy = vi.spyOn(generatorsModule, 'generatePeerId').mockReturnValue(Buffer.from('new-peer-id-12345678'));
    const keySpy = vi.spyOn(generatorsModule, 'generateKey').mockReturnValue('NEWKEY12');

    mkdirSync(CLIENTS_DIR, { recursive: true });
    const filePath = join(CLIENTS_DIR, 'test-switch.client');
    writeFileSync(filePath, '{}');
    createdFiles.push(filePath);

    const manager = createLifecycleManager();
    const torrent = makeTorrent('a');
    manager.torrents.set(torrent.seedState.infoHash, torrent);
    manager.emulatorStates.set(torrent.seedState.infoHash, {
      peerId: Buffer.from('old-peer-id-12345678'),
      key: 'OLDKEY12',
      announceCount: 0,
      startedAnnouncesSent: 0,
      lastKeyRefresh: 0,
    });

    await manager.updateConfig({ client: 'test-switch.client' });

    expect(loadSpy).toHaveBeenCalledOnce();
    expect(peerSpy).toHaveBeenCalledOnce();
    expect(keySpy).toHaveBeenCalledOnce();
    expect(torrent.peerId.equals(Buffer.from('new-peer-id-12345678'))).toBe(true);
    expect(torrent.key).toBe('NEWKEY12');
    saveSpy.mockRestore();
  });

  it('keeps config and runtime state unchanged if client profile loading fails', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const loadSpy = vi.spyOn(profileLoaderModule, 'loadClientProfile').mockImplementation(() => {
      throw new Error('invalid profile');
    });
    const originalConfig = makeConfig();

    mkdirSync(CLIENTS_DIR, { recursive: true });
    const filePath = join(CLIENTS_DIR, 'broken.client');
    writeFileSync(filePath, '{}');
    createdFiles.push(filePath);

    const manager = createLifecycleManager();
    const torrent = makeTorrent('a');
    manager.torrents.set(torrent.seedState.infoHash, torrent);
    manager.emulatorStates.set(torrent.seedState.infoHash, {
      peerId: Buffer.from('old-peer-id-12345678'),
      key: 'OLDKEY12',
      announceCount: 0,
      startedAnnouncesSent: 0,
      lastKeyRefresh: 0,
    });

    await expect(manager.updateConfig({ client: 'broken.client' })).rejects.toThrow('invalid profile');

    expect(loadSpy).toHaveBeenCalledOnce();
    expect(manager.config).toEqual(originalConfig);
    expect(torrent.key).toBe('old-key');
    expect(saveSpy).not.toHaveBeenCalled();
    saveSpy.mockRestore();
  });

  it('updates bandwidth rates when upload rate bounds change', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createLifecycleManager();

    await manager.updateConfig({ minUploadRate: 50, maxUploadRate: 250 });

    expect(manager.bandwidth.updateRates).toHaveBeenCalledWith(50, 250);
    saveSpy.mockRestore();
  });

  it('recomputes eligibility for all torrents when peer thresholds change', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createLifecycleManager({ minLeechers: 1 });
    const eligible = makeTorrent('a', { leechers: 3, seeders: 2 });
    const ineligible = makeTorrent('b', { leechers: 0, seeders: 2 });
    manager.torrents.set(eligible.seedState.infoHash, eligible);
    manager.torrents.set(ineligible.seedState.infoHash, ineligible);

    await manager.updateConfig({ keepTorrentWithZeroLeechers: false });

    expect(manager.bandwidth.updateTorrent).toHaveBeenCalledWith(eligible.seedState.infoHash, { eligible: true });
    expect(manager.bandwidth.updateTorrent).toHaveBeenCalledWith(ineligible.seedState.infoHash, { eligible: false });
    saveSpy.mockRestore();
  });

  it('un-completes torrents and restarts their deletion countdown when the max ratio target rises', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createLifecycleManager({ uploadRatioTarget: 1 });
    const torrent = makeTorrent('a', { completed: true });
    torrent.seedState.uploaded = 1500;
    torrent.seedState.ratioRoll = 0.5;
    torrent.seedState.completedAt = 1;
    manager.torrents.set(torrent.id, torrent);

    await manager.updateConfig({ maxRatioTarget: 3 });

    expect(torrent.completed).toBe(false);
    expect(torrent.seedState.completedAt).toBeUndefined();
    saveSpy.mockRestore();
  });

  it('rejects a ratio range with the max below the min and leaves the config untouched', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createLifecycleManager({ uploadRatioTarget: 2 });

    await expect(manager.updateConfig({ maxRatioTarget: 1 })).rejects.toThrow(/lower than the min/);

    expect(manager.config.maxRatioTarget).toBe(-1);
    expect(saveSpy).not.toHaveBeenCalled();
    saveSpy.mockRestore();
  });

  it('rebalances active slots and restarts rotation timer when simultaneousSeed changes while running', async () => {
    const saveSpy = vi.spyOn(configStore, 'saveConfig').mockImplementation(() => {});
    const manager = createLifecycleManager({ simultaneousSeed: -1, seedRotationInterval: 15 });
    manager.running = true;
    manager.rebalanceActiveTorrents = vi.fn();
    manager.startRotationTimer = vi.fn();

    await manager.updateConfig({ simultaneousSeed: 2 });

    expect(manager.rebalanceActiveTorrents).toHaveBeenCalledOnce();
    expect(manager.startRotationTimer).toHaveBeenCalledOnce();
    saveSpy.mockRestore();
  });

  it('scans the torrents directory and loads only .torrent files', () => {
    mkdirSync(TORRENTS_DIR, { recursive: true });
    const torrentPath = join(TORRENTS_DIR, 'scan-test.torrent');
    const ignoredPath = join(TORRENTS_DIR, 'scan-test.txt');
    writeFileSync(torrentPath, 'dummy');
    writeFileSync(ignoredPath, 'ignore');
    createdFiles.push(torrentPath, ignoredPath);

    const parseSpy = vi.spyOn(torrentParserModule, 'parseTorrentFile').mockImplementation((filePath) => ({
      infoHash: Buffer.from('1'.repeat(40), 'hex'),
      name: 'scan-test',
      totalSize: 1000,
      files: [],
      trackers: ['http://tracker.example.com/announce'],
      pieceLength: 262144,
      isPrivate: false,
      filePath,
    }));

    const manager = createLifecycleManager();
    scanTorrents(manager);

    expect(parseSpy).toHaveBeenCalledWith(torrentPath);
    expect(parseSpy).not.toHaveBeenCalledWith(ignoredPath);
    expect(manager.torrents.size).toBeGreaterThanOrEqual(1);
  });

  it('cleans up partial startup state when connection startup fails', async () => {
    const manager = createLifecycleManager();
    const torrent = makeTorrent('a', { active: true });
    manager.torrents.set(torrent.seedState.infoHash, torrent);
    manager.connection.start = vi.fn(async () => {
      throw new Error('listen failed');
    });

    await expect(manager.start()).rejects.toThrow('listen failed');

    expect(manager.running).toBe(false);
    expect(manager.pollTimer.running).toBe(false);
    expect(manager.stateSaveTimer.running).toBe(false);
    expect(manager.scheduler.clear).toHaveBeenCalledOnce();
    expect(manager.connection.stop).toHaveBeenCalledOnce();
    expect(manager.bandwidth.start).not.toHaveBeenCalled();
    expect(manager.activatedAt.size).toBe(0);
  });
});
