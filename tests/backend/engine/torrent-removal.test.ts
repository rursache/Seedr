import { describe, it, expect } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { AppConfig } from '@src/types/index.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const BASE_CONFIG: Partial<AppConfig> = { port: 0, seedRotationInterval: -1, minLeechers: 0, minSeeders: 0 };
const createManager = (overrides: Partial<AppConfig> = {}) =>
  createTestManager({ ...BASE_CONFIG, ...overrides }, { port: 51413 });

describe('SeedManager torrent file deletion', () => {
  function withTorrentFile(manager: any, id: string) {
    const dir = mkdtempSync(join(tmpdir(), 'seedr-remove-'));
    const filePath = join(dir, `${id}.torrent`);
    writeFileSync(filePath, 'x');
    const torrent = makeManagedTorrent(id, { active: false, completed: false });
    torrent.meta.filePath = filePath;
    manager.torrents.set(torrent.seedState.infoHash, torrent);
    return { dir, filePath, hash: torrent.seedState.infoHash };
  }

  it('deletes the .torrent when asked to', async () => {
    const manager = createManager();
    manager.running = false;
    const { dir, filePath, hash } = withTorrentFile(manager, 'a');

    await manager.removeTorrent(hash, true);

    expect(existsSync(filePath)).toBe(false);
    expect(manager.torrents.has(hash)).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });

  it('leaves the file alone by default, which is how the watcher calls it', async () => {
    const manager = createManager();
    manager.running = false;
    const { dir, filePath, hash } = withTorrentFile(manager, 'b');

    await manager.removeTorrent(hash);

    expect(existsSync(filePath)).toBe(true);
    expect(manager.torrents.has(hash)).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });

  it('treats an already missing file as success', async () => {
    const manager = createManager();
    manager.running = false;
    const { dir, filePath, hash } = withTorrentFile(manager, 'c');
    rmSync(filePath);

    await expect(manager.removeTorrent(hash, true)).resolves.toBeUndefined();

    expect(manager.torrents.has(hash)).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });

  it('keeps the torrent loaded when the file cannot be deleted', async () => {
    const manager = createManager();
    manager.running = false;
    const dir = mkdtempSync(join(tmpdir(), 'seedr-remove-'));
    const filePath = join(dir, 'undeletable.torrent');
    mkdirSync(filePath);
    const torrent = makeManagedTorrent('d', { active: false, completed: false });
    torrent.meta.filePath = filePath;
    const hash = torrent.seedState.infoHash;
    manager.torrents.set(hash, torrent);

    await expect(manager.removeTorrent(hash, true)).rejects.toThrow();

    expect(manager.torrents.has(hash)).toBe(true);
    rmSync(dir, { recursive: true, force: true });
  });
});
