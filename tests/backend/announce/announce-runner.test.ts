import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnnounceResult } from '@src/announce/announcer.js';
import type { AppConfig, TorrentRuntimeState } from '@src/types/index.js';
import { makeAnnounceResponse, makeEmulatorState, makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

vi.mock('@src/announce/announcer.js', () => ({
  performAnnounce: vi.fn(),
}));

import { performAnnounce } from '@src/announce/announcer.js';
import { announceForTorrent, pollScheduler } from '@src/announce/announce-runner.js';
import { getAnnounceRetryDelay } from '@src/announce/retry-policy.js';

const mockedAnnounce = vi.mocked(performAnnounce);
const TRACKER = 'http://tracker.example.com/announce';

function succeeded(response: Partial<AnnounceResult['response']> = {}): AnnounceResult {
  return {
    success: true,
    response: makeAnnounceResponse(response),
    trackerUrl: TRACKER,
    trackerIndex: 0,
    consecutiveFailures: 0,
  };
}

function failed(error: string, consecutiveFailures = 1, trackerIndex = 0): AnnounceResult {
  return { success: false, error, trackerUrl: TRACKER, trackerIndex, consecutiveFailures };
}

function setup(config: Partial<AppConfig> = {}) {
  const ctx = createTestManager({ minLeechers: 1, minSeeders: 1, seedRotationInterval: -1, ...config });
  ctx.running = true;
  ctx.bandwidth.consumeAccumulated = vi.fn(() => 700);
  ctx.bandwidth.restoreAccumulated = vi.fn();
  const events: Array<[string, any]> = [];
  for (const name of ['announce:success', 'announce:failure', 'torrent:completed']) {
    ctx.on(name, (payload: unknown) => events.push([name, payload]));
  }

  const add = (id: string, overrides: Partial<TorrentRuntimeState> = {}) => {
    const torrent = makeManagedTorrent(id, overrides);
    const hash = torrent.seedState.infoHash;
    ctx.torrents.set(hash, torrent);
    ctx.emulatorStates.set(hash, makeEmulatorState());
    return { torrent, hash };
  };

  return { ctx, events, add };
}

describe('announceForTorrent', () => {
  beforeEach(() => {
    mockedAnnounce.mockReset();
  });

  it('applies a successful response to the torrent and announces it', async () => {
    const { ctx, events, add } = setup();
    const { torrent, hash } = add('a', { lastEvent: 'started', seeding: false, lastFailureTransient: true });
    mockedAnnounce.mockResolvedValue(succeeded({ seeders: 7, leechers: 3, interval: 900 }));

    await announceForTorrent(ctx, hash, '');

    expect(torrent).toMatchObject({
      seeders: 7,
      leechers: 3,
      interval: 900,
      seeding: true,
      lastEvent: '',
      lastFailureTransient: false,
      currentTracker: TRACKER,
    });
    expect(ctx.bandwidth.updateTorrent).toHaveBeenCalledWith(hash, { seeders: 7, leechers: 3, eligible: true });
    expect(ctx.state.torrents[hash]).toBe(torrent.seedState);
    expect(events).toEqual([
      ['announce:success', { id: hash, infoHash: hash, name: 'torrent-a', tracker: TRACKER, seeders: 7, leechers: 3, uploaded: 0 }],
    ]);
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(hash, 900_000);
  });

  it('marks the torrent ineligible when the new peer counts fail the config thresholds', async () => {
    const { ctx, add } = setup({ keepTorrentWithZeroLeechers: false });
    const { hash } = add('a', { lastEvent: 'started' });
    mockedAnnounce.mockResolvedValue(succeeded({ seeders: 4, leechers: 0 }));

    await announceForTorrent(ctx, hash, '');

    expect(ctx.bandwidth.updateTorrent).toHaveBeenCalledWith(hash, { seeders: 4, leechers: 0, eligible: false });
  });

  it.each([
    [10, 60_000],
    [200_000, 86_400_000],
  ])('clamps a tracker interval of %ss to %sms when rescheduling', async (interval, expected) => {
    const { ctx, add } = setup();
    const { hash } = add('a', { lastEvent: 'started' });
    mockedAnnounce.mockResolvedValue(succeeded({ interval }));

    await announceForTorrent(ctx, hash, '');

    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(hash, expected);
  });

  it('gives back consumed upload and backs off after a transient failure', async () => {
    const { ctx, events, add } = setup();
    const { torrent, hash } = add('a', { lastEvent: 'started', seeding: true });
    const error = 'HTTP tracker returned status 503';
    mockedAnnounce.mockResolvedValue(failed(error, 2, 1));

    await announceForTorrent(ctx, hash, '');

    expect(torrent).toMatchObject({
      seeding: false,
      lastFailureTransient: true,
      consecutiveFailures: 2,
      trackerIndex: 1,
    });
    expect(ctx.bandwidth.restoreAccumulated).toHaveBeenCalledWith(hash, 700);
    expect(ctx.bandwidth.updateTorrent).toHaveBeenCalledWith(hash, { eligible: false });
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(hash, getAnnounceRetryDelay(2, error));
    expect(events).toEqual([['announce:failure', { id: hash, infoHash: hash, name: 'torrent-a', tracker: TRACKER, error }]]);
  });

  it('uses the slow backoff and clears the transient flag for a tracker rejection', async () => {
    const { ctx, add } = setup();
    const { torrent, hash } = add('a', { lastEvent: 'started', lastFailureTransient: true });
    mockedAnnounce.mockResolvedValue(failed('Torrent banned', 2));

    await announceForTorrent(ctx, hash, '');

    expect(torrent.lastFailureTransient).toBe(false);
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(hash, getAnnounceRetryDelay(2, 'Torrent banned'));
  });

  it('does not restore anything when a failed announce consumed no upload', async () => {
    const { ctx, add } = setup();
    const { hash } = add('a');
    mockedAnnounce.mockResolvedValue(failed('timeout'));

    await announceForTorrent(ctx, hash, 'started');

    expect(ctx.bandwidth.restoreAccumulated).not.toHaveBeenCalled();
  });

  it('reports no upload on a started announce', async () => {
    const { ctx, add } = setup();
    const { hash } = add('a');
    mockedAnnounce.mockResolvedValue(succeeded());

    await announceForTorrent(ctx, hash, 'started');

    expect(ctx.bandwidth.consumeAccumulated).not.toHaveBeenCalled();
    expect(mockedAnnounce.mock.calls[0]![0]).toMatchObject({ event: 'started', uploadDelta: 0 });
  });

  it('reports accumulated upload on a regular announce for an eligible torrent', async () => {
    const { ctx, add } = setup();
    const { hash } = add('a', { lastEvent: 'started' });
    mockedAnnounce.mockResolvedValue(succeeded());

    await announceForTorrent(ctx, hash, '');

    expect(ctx.bandwidth.consumeAccumulated).toHaveBeenCalledWith(hash);
    expect(mockedAnnounce.mock.calls[0]![0]).toMatchObject({ event: '', uploadDelta: 700 });
  });

  it('keeps accumulated upload for later when the torrent is not eligible', async () => {
    const { ctx, add } = setup();
    const { hash } = add('a', { lastEvent: 'started', seeders: 0, leechers: 0 });
    mockedAnnounce.mockResolvedValue(succeeded());

    await announceForTorrent(ctx, hash, '');

    expect(ctx.bandwidth.consumeAccumulated).not.toHaveBeenCalled();
    expect(mockedAnnounce.mock.calls[0]![0]).toMatchObject({ uploadDelta: 0 });
  });

  it('flushes accumulated upload on stop even when ineligible and does not reschedule', async () => {
    const { ctx, add } = setup();
    const { hash } = add('a', { lastEvent: 'started', seeders: 0, leechers: 0 });
    mockedAnnounce.mockResolvedValue(succeeded());

    await announceForTorrent(ctx, hash, 'stopped');

    expect(mockedAnnounce.mock.calls[0]![0]).toMatchObject({ event: 'stopped', uploadDelta: 700 });
    expect(ctx.scheduler.schedule).not.toHaveBeenCalled();
  });

  it('does not reschedule a torrent that was deactivated while its announce was in flight', async () => {
    const { ctx, add } = setup();
    const { torrent, hash } = add('a', { lastEvent: 'started' });
    mockedAnnounce.mockImplementation(async () => {
      torrent.active = false;
      return succeeded();
    });

    await announceForTorrent(ctx, hash, '');

    expect(ctx.scheduler.schedule).not.toHaveBeenCalled();
  });

  it('ignores torrents that are no longer registered', async () => {
    const { ctx } = setup();

    await announceForTorrent(ctx, 'f'.repeat(40), 'started');

    expect(mockedAnnounce).not.toHaveBeenCalled();
  });

  it('completes the torrent and hands its slot to a queued torrent once the ratio target is hit', async () => {
    const { ctx, events, add } = setup({ uploadRatioTarget: 1, simultaneousSeed: 1 });
    const { torrent, hash } = add('a', { lastEvent: 'started' });
    torrent.seedState.uploaded = 900;
    const queued = add('b', { active: false, seeding: false });
    mockedAnnounce.mockImplementation(async (options) => {
      options.seedState.uploaded += options.uploadDelta;
      return succeeded();
    });

    await announceForTorrent(ctx, hash, '');
    await ctx.announceLocks.get(hash);

    expect(torrent.completed).toBe(true);
    expect(torrent.seedState.completedAt).toEqual(expect.any(Number));
    expect(torrent.active).toBe(false);
    expect(queued.torrent.active).toBe(true);
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(queued.hash, 0);
    expect(events.filter(([name]) => name === 'torrent:completed')).toEqual([
      ['torrent:completed', { id: hash, infoHash: hash, name: 'torrent-a' }],
    ]);
    expect(mockedAnnounce.mock.calls.map(([options]) => options.event)).toEqual(['', 'stopped']);
    expect(ctx.bandwidth.updateTorrent).toHaveBeenCalledWith(hash, expect.objectContaining({ eligible: false }));
  });

  it('completes each torrent at the target drawn for it within the ratio range', async () => {
    const { ctx, add } = setup({ uploadRatioTarget: 1, maxRatioTarget: 3, simultaneousSeed: -1 });
    const low = add('a', { lastEvent: 'started' });
    const high = add('b', { lastEvent: 'started' });
    low.torrent.seedState.ratioRoll = 0;
    high.torrent.seedState.ratioRoll = 0.5;
    low.torrent.seedState.uploaded = 1500;
    high.torrent.seedState.uploaded = 1500;
    mockedAnnounce.mockResolvedValue(succeeded());

    await announceForTorrent(ctx, low.hash, '');
    await announceForTorrent(ctx, high.hash, '');

    expect(low.torrent.completed).toBe(true);
    expect(high.torrent.completed).toBe(false);
  });

  it('keeps a completed torrent active when slots are unlimited and only reports completion once', async () => {
    const { ctx, events, add } = setup({ uploadRatioTarget: 1, simultaneousSeed: -1 });
    const { torrent, hash } = add('a', { lastEvent: 'started' });
    torrent.seedState.uploaded = 1000;
    add('b', { active: false, seeding: false });
    mockedAnnounce.mockResolvedValue(succeeded());

    await announceForTorrent(ctx, hash, '');
    await announceForTorrent(ctx, hash, '');

    expect(torrent.completed).toBe(true);
    expect(torrent.active).toBe(true);
    expect(events.filter(([name]) => name === 'torrent:completed')).toHaveLength(1);
  });

  it('serializes concurrent announces for the same torrent', async () => {
    const { ctx, add } = setup();
    const { hash } = add('a', { lastEvent: 'started' });
    let release!: (result: AnnounceResult) => void;
    mockedAnnounce
      .mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }))
      .mockResolvedValueOnce(succeeded());

    const first = announceForTorrent(ctx, hash, '');
    const second = announceForTorrent(ctx, hash, 'stopped');
    await vi.waitFor(() => expect(mockedAnnounce).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setImmediate(resolve));
    expect(mockedAnnounce).toHaveBeenCalledTimes(1);

    release(succeeded());
    await Promise.all([first, second]);

    expect(mockedAnnounce.mock.calls.map(([options]) => options.event)).toEqual(['', 'stopped']);
  });

  it('keeps the lock chain alive after an announce throws', async () => {
    const { ctx, add } = setup();
    const { hash } = add('a', { lastEvent: 'started' });
    mockedAnnounce.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(succeeded());

    await expect(announceForTorrent(ctx, hash, '')).resolves.toBeUndefined();
    await announceForTorrent(ctx, hash, '');

    expect(mockedAnnounce).toHaveBeenCalledTimes(2);
    expect(ctx.torrents.get(hash)!.seeding).toBe(true);
  });
});

describe('pollScheduler', () => {
  function setupPoll() {
    const { ctx, add } = setup();
    const fresh = add('a', { lastEvent: '' });
    const stopped = add('b', { lastEvent: 'stopped' });
    const regular = add('c', { lastEvent: 'started' });
    const inactive = add('d', { active: false });
    ctx.scheduler.getDueTasks = vi.fn(() =>
      [fresh, stopped, regular, inactive].map(({ hash }) => ({ id: hash, nextRun: 0 })).concat({
        id: 'e'.repeat(40),
        nextRun: 0,
      })
    );
    ctx.announceForTorrent = vi.fn(async () => {});
    return { ctx, fresh, stopped, regular };
  }

  it('announces due torrents with started for fresh or stopped ones and a regular event otherwise', () => {
    const { ctx, fresh, stopped, regular } = setupPoll();

    pollScheduler(ctx);

    expect(ctx.announceForTorrent.mock.calls).toEqual([
      [fresh.hash, 'started'],
      [stopped.hash, 'started'],
      [regular.hash, ''],
    ]);
  });

  it('does nothing while the engine is not running', () => {
    const { ctx } = setupPoll();
    ctx.running = false;

    pollScheduler(ctx);

    expect(ctx.scheduler.getDueTasks).not.toHaveBeenCalled();
    expect(ctx.announceForTorrent).not.toHaveBeenCalled();
  });
});
