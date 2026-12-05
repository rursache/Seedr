import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig, TorrentMeta, TorrentRuntimeState } from '@src/types/index.js';
import { makeManagedTorrent, makeMeta, makeProfile, makeSeedState } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

vi.mock('@src/torrents/torrent-parser.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return { ...actual, parseTorrentFile: vi.fn() };
});

import { parseTorrentFile } from '@src/torrents/torrent-parser.js';
import { addTorrent, findTorrentByPath, removeTorrent } from '@src/engine/torrent-registry.js';
import { torrentEntryId } from '@src/torrents/torrent-identity.js';

const mockedParse = vi.mocked(parseTorrentFile);

function metaFor(id: string, passkey = '1', overrides: Partial<TorrentMeta> = {}): TorrentMeta {
  return makeMeta({
    infoHash: Buffer.from(id.repeat(40), 'hex'),
    name: `torrent-${id}`,
    filePath: `/torrents/${id}.torrent`,
    trackers: [`http://tracker-${id}.example.com/${passkey}/announce`],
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
    const [, id, passkey] = filePath.match(/\/(\w)(?:-(\w+))?\.torrent$/)!;
    return metaFor(id!, passkey, { filePath });
  });

  const put = (id: string, overrides: Partial<TorrentRuntimeState> = {}) => {
    const torrent = makeManagedTorrent(id, overrides);
    const hash = torrent.id;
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
const entryOf = (id: string, passkey = '1') => torrentEntryId(metaFor(id, passkey));

describe('addTorrent', () => {
  beforeEach(() => {
    mockedParse.mockReset();
  });

  it('registers a parsed torrent with a fresh identity and seed state', () => {
    const { ctx, events } = setup();

    expect(addTorrent(ctx, '/torrents/a.torrent')).toBe('added');

    const torrent = ctx.torrents.get(entryOf('a'))!;
    expect(torrent).toMatchObject({
      id: entryOf('a'),
      active: true,
      seeding: false,
      completed: false,
      lastEvent: '',
      currentTracker: 'http://tracker-a.example.com/1/announce',
      seedState: { infoHash: hashOf('a'), uploaded: 0, announceCount: 0 },
    });
    expect(torrent.peerId.toString()).toMatch(/^-qB5140-/);
    expect(ctx.emulatorStates.get(entryOf('a'))!.peerId).toBe(torrent.peerId);
    expect(events).toEqual([
      ['torrent:added', { id: entryOf('a'), infoHash: hashOf('a'), name: 'torrent-a' }],
    ]);
  });

  it('rejects a torrent that is already loaded with the same trackers', () => {
    const { ctx, events } = setup({ allowDuplicateTorrents: true });
    addTorrent(ctx, '/torrents/a.torrent');
    const original = ctx.torrents.get(entryOf('a'));

    expect(addTorrent(ctx, '/torrents/a.torrent')).toBe('already-loaded');

    expect(ctx.torrents.size).toBe(1);
    expect(ctx.torrents.get(entryOf('a'))).toBe(original);
    expect(events).toHaveLength(1);
  });

  it('rejects the same info hash with another passkey while duplicates are disabled', () => {
    const { ctx, events } = setup();
    addTorrent(ctx, '/torrents/a.torrent');

    expect(addTorrent(ctx, '/torrents/a-2.torrent')).toBe('duplicate-info-hash');

    expect([...ctx.torrents.keys()]).toEqual([entryOf('a')]);
    expect(events).toHaveLength(1);
  });

  it('loads the same info hash with another passkey as a separate entry when duplicates are enabled', () => {
    const { ctx } = setup({ allowDuplicateTorrents: true });

    expect(addTorrent(ctx, '/torrents/a.torrent')).toBe('added');
    expect(addTorrent(ctx, '/torrents/a-2.torrent')).toBe('added');

    const first = ctx.torrents.get(entryOf('a'))!;
    const second = ctx.torrents.get(entryOf('a', '2'))!;
    expect(first.seedState.infoHash).toBe(hashOf('a'));
    expect(second.seedState.infoHash).toBe(hashOf('a'));
    expect(second.seedState).not.toBe(first.seedState);
    expect(second.currentTracker).toBe('http://tracker-a.example.com/2/announce');
    expect(second.meta.filePath).toBe('/torrents/a-2.torrent');
    expect(ctx.emulatorStates.get(entryOf('a', '2'))).not.toBe(ctx.emulatorStates.get(entryOf('a')));
  });

  it('returns invalid instead of throwing when the file cannot be parsed', () => {
    const { ctx, events } = setup();
    mockedParse.mockImplementation(() => {
      throw new Error('Invalid torrent file');
    });

    expect(addTorrent(ctx, '/torrents/a.torrent')).toBe('invalid');
    expect(ctx.torrents.size).toBe(0);
    expect(events).toEqual([]);
  });

  it('queues torrents beyond the simultaneous seed limit', () => {
    const { ctx } = setup({ simultaneousSeed: 1 });

    addTorrent(ctx, '/torrents/a.torrent');
    addTorrent(ctx, '/torrents/b.torrent');

    expect(ctx.torrents.get(entryOf('a'))!.active).toBe(true);
    expect(ctx.torrents.get(entryOf('b'))!.active).toBe(false);
  });

  it('does not count completed torrents against the limit', () => {
    const { ctx, put } = setup({ simultaneousSeed: 1 });
    put('c', { completed: true });

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.torrents.get(entryOf('a'))!.active).toBe(true);
  });

  it('resumes from the persisted seed state', () => {
    const { ctx } = setup();
    const persisted = makeSeedState({ infoHash: hashOf('a'), uploaded: 123_456, announceCount: 9 });
    ctx.state.torrents[entryOf('a')] = persisted;

    addTorrent(ctx, '/torrents/a.torrent');

    const torrent = ctx.torrents.get(entryOf('a'))!;
    expect(torrent.seedState).toBe(persisted);
    expect(torrent.announceCount).toBe(9);
  });

  it('draws a ratio roll for a new torrent and keeps the persisted one on reload', () => {
    const { ctx } = setup();
    ctx.state.torrents[entryOf('b')] = makeSeedState({ infoHash: hashOf('b'), ratioRoll: 0.42 });

    addTorrent(ctx, '/torrents/a.torrent');
    addTorrent(ctx, '/torrents/b.torrent');

    const roll = ctx.torrents.get(entryOf('a'))!.seedState.ratioRoll!;
    expect(roll).toBeGreaterThanOrEqual(0);
    expect(roll).toBeLessThan(1);
    expect(ctx.torrents.get(entryOf('b'))!.seedState.ratioRoll).toBe(0.42);
  });

  it('moves seed state saved under the bare info hash to the entry id', () => {
    const { ctx } = setup({ allowDuplicateTorrents: true });
    const legacy = makeSeedState({ infoHash: hashOf('a'), uploaded: 777 });
    ctx.state.torrents[hashOf('a')] = legacy;

    addTorrent(ctx, '/torrents/a.torrent');
    addTorrent(ctx, '/torrents/a-2.torrent');

    expect(ctx.torrents.get(entryOf('a'))!.seedState).toBe(legacy);
    expect(ctx.torrents.get(entryOf('a', '2'))!.seedState.uploaded).toBe(0);
    expect(ctx.state.torrents[entryOf('a')]).toBe(legacy);
    expect(ctx.state.torrents[hashOf('a')]).toBeUndefined();
  });

  it('only touches bandwidth and the scheduler while running', () => {
    const { ctx } = setup();

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.bandwidth.registerTorrent).not.toHaveBeenCalled();
    expect(ctx.scheduler.schedule).not.toHaveBeenCalled();
    expect(ctx.activatedAt.has(entryOf('a'))).toBe(false);
  });

  it('registers with bandwidth and schedules an immediate announce for an active torrent while running', () => {
    const { ctx } = setup();
    ctx.running = true;

    addTorrent(ctx, '/torrents/a.torrent');

    expect(ctx.bandwidth.registerTorrent).toHaveBeenCalledWith({
      id: entryOf('a'),
      seeders: 0,
      leechers: 0,
      active: true,
      eligible: false,
    });
    expect(ctx.scheduler.schedule).toHaveBeenCalledWith(entryOf('a'), 0);
    expect(ctx.activatedAt.has(entryOf('a'))).toBe(true);
  });

  it('registers a queued torrent with bandwidth but does not schedule it', () => {
    const { ctx } = setup({ simultaneousSeed: 1 });
    ctx.running = true;
    addTorrent(ctx, '/torrents/a.torrent');
    vi.mocked(ctx.scheduler.schedule).mockClear();

    addTorrent(ctx, '/torrents/b.torrent');

    expect(ctx.bandwidth.registerTorrent).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: entryOf('b'), active: false })
    );
    expect(ctx.scheduler.schedule).not.toHaveBeenCalled();
    expect(ctx.activatedAt.has(entryOf('b'))).toBe(false);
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
    expect(events).toEqual([['torrent:removed', { id: hash, infoHash: hash, name: 'torrent-a' }]]);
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
