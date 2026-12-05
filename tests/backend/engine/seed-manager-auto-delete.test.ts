import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function runningManager(days: number) {
  const manager = createTestManager({ uploadRatioTarget: 1, deleteCompletedAfterDays: days });
  manager.scheduler.getDueTasks = vi.fn(() => []);
  manager.announceForTorrent = vi.fn(async () => {});
  manager.removeTorrent = vi.fn(async (id: string) => {
    manager.torrents.delete(id);
  });
  const torrent = makeManagedTorrent('a');
  torrent.seedState.uploaded = 2000;
  manager.torrents.set(torrent.id, torrent);
  return { manager, torrent };
}

describe('SeedManager auto delete', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('deletes a torrent once its delay after reaching the ratio target has passed while seeding', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { manager, torrent } = runningManager(1);

    await manager.start();
    expect(torrent.seedState.completedAt).toBe(0);

    await vi.advanceTimersByTimeAsync(DAY_MS - 60_000);
    expect(manager.removeTorrent).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(manager.removeTorrent).toHaveBeenCalledWith(torrent.id, true, expect.stringMatching(/1 days after/));

    await manager.stop();
  });

  it('stops sweeping once seeding stops', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { manager } = runningManager(0);
    manager.deleteDueTorrents = vi.fn(async () => {});

    await manager.start();
    await manager.stop();
    await vi.advanceTimersByTimeAsync(5 * 60_000);

    expect(manager.deleteDueTorrents).not.toHaveBeenCalled();
  });

  it('runs one sweep at a time', async () => {
    const { manager } = runningManager(0);
    let release!: () => void;
    manager.removeTorrent = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    manager.torrents.get('a'.repeat(40))!.completed = true;
    manager.torrents.get('a'.repeat(40))!.seedState.completedAt = 0;

    const first = manager.deleteDueTorrents();
    const second = manager.deleteDueTorrents();
    release();
    await Promise.all([first, second]);

    expect(second).toBe(first);
    expect(manager.removeTorrent).toHaveBeenCalledTimes(1);
  });
});
