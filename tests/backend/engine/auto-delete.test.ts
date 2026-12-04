import { afterEach, describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { AppConfig, TorrentRuntimeState } from '@src/types/index.js';
import { AUTO_DELETE_REASON, deleteCompletedTorrents, findTorrentsDueForDeletion } from '@src/engine/auto-delete.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 100 * DAY;

const dirs: string[] = [];

function setup(config: Partial<AppConfig>) {
  const manager = createTestManager({ port: 0, ...config });
  manager.running = false;
  const events: Array<[string, unknown]> = [];
  manager.on('torrent:removed', (data: unknown) => events.push(['torrent:removed', data]));

  function add(id: string, overrides: Partial<TorrentRuntimeState>, goalReachedAt?: number) {
    const dir = mkdtempSync(join(tmpdir(), 'seedr-auto-delete-'));
    dirs.push(dir);
    const torrent = makeManagedTorrent(id, { active: false, ...overrides });
    torrent.meta.filePath = join(dir, `${id}.torrent`);
    writeFileSync(torrent.meta.filePath, 'x');
    if (goalReachedAt !== undefined) torrent.seedState.goalReachedAt = goalReachedAt;
    manager.torrents.set(torrent.seedState.infoHash, torrent);
    return { hash: torrent.seedState.infoHash, filePath: torrent.meta.filePath };
  }

  return { manager, events, add };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('findTorrentsDueForDeletion', () => {
  it('picks only completed torrents whose delay has fully elapsed', () => {
    const { manager, add } = setup({ deleteCompletedAfterDays: 3 });
    const expired = add('a', { completed: true }, NOW - 3 * DAY);
    add('b', { completed: true }, NOW - 3 * DAY + 1);
    add('c', { completed: false });
    add('d', { completed: false }, NOW - 10 * DAY);

    expect(findTorrentsDueForDeletion(manager, NOW)).toEqual([expired.hash]);
  });

  it('never deletes anything when the setting is -1', () => {
    const { manager, add } = setup({ deleteCompletedAfterDays: -1 });
    add('a', { completed: true }, 0);

    expect(findTorrentsDueForDeletion(manager, NOW)).toEqual([]);
  });

  it('deletes right away with a delay of zero days', () => {
    const { manager, add } = setup({ deleteCompletedAfterDays: 0 });
    const { hash } = add('a', { completed: true }, NOW);

    expect(findTorrentsDueForDeletion(manager, NOW)).toEqual([hash]);
  });

  it('supports fractional days', () => {
    const { manager, add } = setup({ deleteCompletedAfterDays: 0.5 });
    const { hash } = add('a', { completed: true }, NOW - DAY / 2);
    add('b', { completed: true }, NOW - DAY / 4);

    expect(findTorrentsDueForDeletion(manager, NOW)).toEqual([hash]);
  });
});

describe('deleteCompletedTorrents', () => {
  it('unloads due torrents, deletes their files and says why in the event', async () => {
    const { manager, events, add } = setup({ deleteCompletedAfterDays: 2 });
    const due = add('a', { completed: true }, NOW - 5 * DAY);
    const kept = add('b', { completed: true }, NOW - DAY);

    await deleteCompletedTorrents(manager, NOW);

    expect(manager.torrents.has(due.hash)).toBe(false);
    expect(existsSync(due.filePath)).toBe(false);
    expect(manager.torrents.has(kept.hash)).toBe(true);
    expect(existsSync(kept.filePath)).toBe(true);
    expect(events).toEqual([
      ['torrent:removed', { infoHash: due.hash, name: 'torrent-a', reason: AUTO_DELETE_REASON }],
    ]);
  });

  it('keeps going when one torrent cannot be deleted', async () => {
    const { manager, add } = setup({ deleteCompletedAfterDays: 0 });
    const broken = add('a', { completed: true }, NOW);
    const fine = add('b', { completed: true }, NOW);
    rmSync(broken.filePath);
    const torrent = manager.torrents.get(broken.hash);
    torrent.meta.filePath = join(broken.filePath, '..');

    await deleteCompletedTorrents(manager, NOW);

    expect(manager.torrents.has(broken.hash)).toBe(true);
    expect(manager.torrents.has(fine.hash)).toBe(false);
  });
});
