import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig, TorrentMeta, TorrentRuntimeState, TorrentSeedState } from '@src/types/index.js';
import { makeManagedTorrent, makeMeta, makeProfile, makeSeedState } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

vi.mock('@src/torrents/torrent-parser.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return { ...actual, parseTorrentFile: vi.fn() };
});

import { parseTorrentFile } from '@src/torrents/torrent-parser.js';
import { addTorrent, findTorrentByPath, removeTorrent } from '@src/engine/torrent-registry.js';

const mockedParse = vi.mocked(parseTorrentFile);

function metaFor(id: string, overrides: Partial<TorrentMeta> = {}): TorrentMeta {
  return makeMeta({
    infoHash: Buffer.from(id.repeat(40), 'hex'),
    name: `torrent-${id}`,
    filePath: `/torrents/${id}.torrent`,
    trackers: [`http://tracker-${id}.example.com/announce`],
    ...overrides,
  });
}

function setup(config: Partial<AppConfig> = {}) {
  const ctx = createTestManager({ seedRotationInterval: -1, ...config }, { profile: makeProfile() });
  ctx.announceForTorrent = vi.fn(async () => {});
  const events: Array<[string, unknown]> = [];
  for (const name of ['torrent:added', 'torrent:removed']) {
    ctx.on(name, (payload: unknown) => events.push([name, payload]));
  }
  mockedParse.mockImplementation((filePath: string) => {
    const id = filePath.match(/\/(\w)\.torrent$/)![1]!;
    return metaFor(id);
  });

  const put = (id: string, overrides: Partial<TorrentRuntimeState> = {}) => {
    const torrent = makeManagedTorrent(id, overrides);
    const hash = torrent.seedState.infoHash;
    ctx.torrents.set(hash, torrent);
    ctx.emulatorStates.set(hash, {} as never);
    ctx.announceLocks.set(hash, Promise.resolve());
    ctx.activatedAt.set(hash, 1);
    ctx.state.torrents[hash] = torrent.seedState;
    return { torrent, hash };
  };

  return { ctx, events, put };
}

const hashOf = (id: string) => id.repeat(40);

describe('addTorrent', () => {
  beforeEach(() => {
    mockedParse.mockReset();
  });

  it('adds a public torrent as finished without announcing, so the deletion delay starts', () => {
    const { ctx } = setup({ simultaneousSeed: -1 });
    ctx.running = true;
    const completed: unknown[] = [];
    ctx.on('torrent:completed', (payload: unknown) => completed.push(payload));
    mockedParse.mockImplementation(() => metaFor('a', { isPrivate: false }));

    addTorrent(ctx, '/torrents/a.torrent');

    const torrent = ctx.torrents.get(hashOf('a'))!;
    expect(torrent.active).toBe(false);
    expect(torrent.completed).toBe(true);
    expect(torrent.seedState.goalReachedAt).toBeDefined();
    expect(ctx.scheduler.schedule).not.toHaveBeenCalled();
    expect(completed).toEqual([{ infoHash: hashOf('a'), name: 'torrent-a', reason: 'Excluded by the private and public tracker settings' }]);
  });

  it('keeps the original deletion countdown of a public torrent across restarts', () => {
    const { ctx } = setup();
    const completed: unknown[] = [];
    ctx.on('torrent:completed', (payload: unknown) => completed.push(payload));
    ctx.state.torrents[hashOf('a')] = makeSeedState({ infoHash: hashOf('a'), goalReachedAt: 1234 });
    mockedParse.mockImplementation(() => metaFor('a', { isPrivate: false }));

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.torrents.get(hashOf('a'))!.seedState.goalReachedAt).toBe(1234);
    expect(completed).toEqual([]);
  });

  it('seeds a flagless torrent whose tracker is whitelisted', () => {
    const { ctx } = setup({ privateTrackers: ['example.com'] });
    mockedParse.mockImplementation(() => metaFor('a', { isPrivate: false }));

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.torrents.get(hashOf('a'))).toMatchObject({ active: true, completed: false });
  });

  it('registers a parsed torrent with a fresh identity and seed state', () => {
    const { ctx, events } = setup();

    expect(addTorrent(ctx, '/torrents/a.torrent')).toBe(true);

    const torrent = ctx.torrents.get(hashOf('a'))!;
    expect(torrent).toMatchObject({
      active: true,
      seeding: false,
      completed: false,
      lastEvent: '',
      currentTracker: 'http://tracker-a.example.com/announce',
      seedState: { infoHash: hashOf('a'), uploaded: 0, announceCount: 0 },
    });
    expect(torrent.peerId.toString()).toMatch(/^-qB5140-/);
    expect(ctx.emulatorStates.get(hashOf('a'))!.peerId).toBe(torrent.peerId);
    expect(events).toEqual([['torrent:added', { infoHash: hashOf('a'), name: 'torrent-a' }]]);
  });

  it('rejects a torrent that is already loaded', () => {
    const { ctx, events } = setup();
    addTorrent(ctx, '/torrents/a.torrent');
    const original = ctx.torrents.get(hashOf('a'));

    expect(addTorrent(ctx, '/torrents/a.torrent')).toBe(false);

    expect(ctx.torrents.size).toBe(1);
    expect(ctx.torrents.get(hashOf('a'))).toBe(original);
    expect(events).toHaveLength(1);
  });

  it('returns false instead of throwing when the file cannot be parsed', () => {
    const { ctx, events } = setup();
    mockedParse.mockImplementation(() => {
      throw new Error('Invalid torrent file');
    });

    expect(addTorrent(ctx, '/torrents/a.torrent')).toBe(false);
    expect(ctx.torrents.size).toBe(0);
    expect(events).toEqual([]);
  });

  it('queues torrents beyond the simultaneous seed limit', () => {
    const { ctx } = setup({ simultaneousSeed: 1 });

    addTorrent(ctx, '/torrents/a.torrent');
    addTorrent(ctx, '/torrents/b.torrent');

    expect(ctx.torrents.get(hashOf('a'))!.active).toBe(true);
    expect(ctx.torrents.get(hashOf('b'))!.active).toBe(false);
  });

  it('does not count completed torrents against the limit', () => {
    const { ctx, put } = setup({ simultaneousSeed: 1 });
    put('c', { completed: true });

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.torrents.get(hashOf('a'))!.active).toBe(true);
  });

  it('resumes from the persisted seed state', () => {
    const { ctx } = setup();
    const persisted = makeSeedState({ infoHash: hashOf('a'), uploaded: 123_456, announceCount: 9 });
    ctx.state.torrents[hashOf('a')] = persisted;

    addTorrent(ctx, '/torrents/a.torrent');

    const torrent = ctx.torrents.get(hashOf('a'))!;
    expect(torrent.seedState).toBe(persisted);
    expect(torrent.announceCount).toBe(9);
  });

  it('keeps persisted ratio and seed time rolls and draws them for state saved without them', () => {
    const { ctx } = setup();
    ctx.state.torrents[hashOf('a')] = makeSeedState({ infoHash: hashOf('a'), ratioRoll: 0.25, seedTimeRoll: 0.75 });
    const legacy = makeSeedState({ infoHash: hashOf('b') }) as Partial<TorrentSeedState>;
    delete legacy.ratioRoll;
    delete legacy.seedTimeRoll;
    ctx.state.torrents[hashOf('b')] = legacy as TorrentSeedState;

    addTorrent(ctx, '/torrents/a.torrent');
    addTorrent(ctx, '/torrents/b.torrent');
    addTorrent(ctx, '/torrents/c.torrent');

    expect(ctx.torrents.get(hashOf('a'))!.seedState.ratioRoll).toBe(0.25);
    expect(ctx.torrents.get(hashOf('a'))!.seedState.seedTimeRoll).toBe(0.75);
    for (const id of ['b', 'c']) {
      const { ratioRoll, seedTimeRoll } = ctx.torrents.get(hashOf(id))!.seedState;
      for (const roll of [ratioRoll, seedTimeRoll]) {
        expect(roll).toBeGreaterThanOrEqual(0);
        expect(roll).toBeLessThan(1);
      }
    }
  });

  it('only touches bandwidth and the scheduler while running', () => {
    const { ctx } = setup();

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.bandwidth.registerTorrent).not.toHaveBeenCalled();
    expect(ctx.scheduler.schedule).not.toHaveBeenCalled();
    expect(ctx.activatedAt.has(hashOf('a'))).toBe(false);
  });

  it('registers with bandwidth and schedules an immediate announce for an active torrent while running', () => {
    const { ctx } = setup();
    ctx.running = true;

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.bandwidth.registerTorrent).toHaveBeenCalledWith({
      infoHash: hashOf('a'),
      seeders: 0,
      leechers: 0,
      active: true,
      eligible: false,
    });
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(hashOf('a'), 0);
    expect(ctx.activatedAt.has(hashOf('a'))).toBe(true);
  });

  it('registers a queued torrent with bandwidth but does not schedule it', () => {
    const { ctx } = setup({ simultaneousSeed: 1 });
    ctx.running = true;
    addTorrent(ctx, '/torrents/a.torrent');
    vi.mocked(ctx.scheduler.schedule).mockClear();

    addTorrent(ctx, '/torrents/b.torrent');

    expect(ctx.bandwidth.registerTorrent).toHaveBeenLastCalledWith(
      expect.objectContaining({ infoHash: hashOf('b'), active: false })
    );
    expect(ctx.scheduler.schedule).not.toHaveBeenCalled();
    expect(ctx.activatedAt.has(hashOf('b'))).toBe(false);
  });
});

describe('removeTorrent', () => {
  it('announces stopped and clears every trace of the torrent', async () => {
    const { ctx, events, put } = setup();
    ctx.running = true;
    const { hash } = put('a', { lastEvent: 'started' });

    await removeTorrent(ctx, hash);

    expect(ctx.announceForTorrent).toHaveBeenCalledWith(hash, 'stopped');
    expect(ctx.scheduler.remove).toHaveBeenCalledWith(hash);
    expect(ctx.bandwidth.removeTorrent).toHaveBeenCalledWith(hash);
    expect(ctx.torrents.has(hash)).toBe(false);
    expect(ctx.emulatorStates.has(hash)).toBe(false);
    expect(ctx.announceLocks.has(hash)).toBe(false);
    expect(ctx.activatedAt.has(hash)).toBe(false);
    expect(ctx.state.torrents[hash]).toBeUndefined();
    expect(events).toEqual([['torrent:removed', { infoHash: hash, name: 'torrent-a' }]]);
  });

  it('waits for the stopped announce before dropping the torrent', async () => {
    const { ctx, put } = setup();
    ctx.running = true;
    const { hash } = put('a');
    let presentDuringAnnounce = false;
    ctx.announceForTorrent = vi.fn(async () => {
      presentDuringAnnounce = ctx.torrents.has(hash);
    });

    await removeTorrent(ctx, hash);

    expect(presentDuringAnnounce).toBe(true);
  });

  it('still removes the torrent when the stopped announce rejects', async () => {
    const { ctx, put } = setup();
    ctx.running = true;
    const { hash } = put('a');
    ctx.announceForTorrent = vi.fn(async () => {
      throw new Error('tracker down');
    });

    await expect(removeTorrent(ctx, hash)).resolves.toBeUndefined();
    expect(ctx.torrents.has(hash)).toBe(false);
  });

  it.each([
    ['the engine is stopped', false, { active: true }],
    ['the torrent is queued', true, { active: false }],
    ['stopped was already sent', true, { lastEvent: 'stopped' as const }],
  ])('skips the stopped announce when %s', async (_label, running, overrides) => {
    const { ctx, put } = setup();
    ctx.running = running;
    const { hash } = put('a', overrides);

    await removeTorrent(ctx, hash);

    expect(ctx.announceForTorrent).not.toHaveBeenCalled();
    expect(ctx.torrents.has(hash)).toBe(false);
  });

  it('activates the next queued torrent when a slot holder is removed while running', async () => {
    const { ctx, put } = setup({ simultaneousSeed: 1 });
    ctx.running = true;
    const { hash } = put('a');
    const queued = put('b', { active: false });

    await removeTorrent(ctx, hash);

    expect(queued.torrent.active).toBe(true);
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(queued.hash, 0);
  });

  it.each([
    ['a queued torrent', { active: false }],
    ['a completed torrent', { completed: true }],
  ])('does not promote anything when removing %s', async (_label, overrides) => {
    const { ctx, put } = setup({ simultaneousSeed: 1 });
    const { hash } = put('a', overrides);
    const queued = put('b', { active: false });

    await removeTorrent(ctx, hash);

    expect(queued.torrent.active).toBe(false);
  });

  it('ignores an unknown hash', async () => {
    const { ctx, events } = setup();

    await removeTorrent(ctx, hashOf('f'));

    expect(ctx.bandwidth.removeTorrent).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });
});

describe('findTorrentByPath', () => {
  it('returns the hash of the torrent loaded from the given file', () => {
    const { ctx, put } = setup();
    put('a');
    const { hash } = put('b');

    expect(findTorrentByPath(ctx, '/tmp/b.torrent')).toBe(hash);
    expect(findTorrentByPath(ctx, '/tmp/missing.torrent')).toBeNull();
  });
});
