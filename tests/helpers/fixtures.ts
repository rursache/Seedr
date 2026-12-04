import type {
  AnnounceResponse,
  AppConfig,
  ClientProfile,
  EmulatorState,
  TorrentMeta,
  TorrentRuntimeState,
  TorrentSeedState,
} from '@src/types/index.js';

export function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    client: 'test.client',
    port: 49152,
    minUploadRate: 100,
    maxUploadRate: 500,
    simultaneousSeed: -1,
    seedRotationInterval: 15,
    keepTorrentWithZeroLeechers: true,
    skipIfNoPeers: true,
    minLeechers: 1,
    minSeeders: 1,
    minRatioTarget: -1,
    maxRatioTarget: -1,
    minSeedTime: -1,
    maxSeedTime: -1,
    deleteCompletedAfterDays: -1,
    privateTrackers: [],
    publicTrackers: [],
    seedPrivateTorrents: true,
    seedPublicTorrents: false,
    showFileName: true,
    theme: 'midnight',
    colorStyle: 'auto',
    ...overrides,
  };
}

export function makeProfile(overrides: Partial<ClientProfile> = {}): ClientProfile {
  return {
    keyGenerator: { algorithm: { type: 'HASH', length: 8 }, refreshOn: 'NEVER', keyCase: 'upper' },
    peerIdGenerator: {
      algorithm: { type: 'REGEX', pattern: '-qB5140-[A-Za-z0-9]{12}' },
      refreshOn: 'NEVER',
      shouldUrlEncode: false,
    },
    urlEncoder: { encodingExclusionPattern: '[A-Za-z0-9~]', encodedHexCase: 'upper' },
    query: '?info_hash={infohash}&peer_id={peerid}&port={port}&uploaded={uploaded}&downloaded={downloaded}&left={left}&event={event}&numwant={numwant}&compact=1&no_peer_id=1',
    numwant: 200,
    numwantOnStop: 0,
    requestHeaders: [{ name: 'User-Agent', value: 'qBittorrent/5.1.4' }],
    ...overrides,
  };
}

export function makeMeta(overrides: Partial<TorrentMeta> = {}): TorrentMeta {
  return {
    infoHash: Buffer.from('01234567890123456789'),
    name: 'test-torrent',
    totalSize: 1024 * 1024,
    pieceLength: 262144,
    files: [{ path: 'test.txt', length: 1024 * 1024 }],
    trackers: ['http://tracker1.example.com/announce'],
    isPrivate: true,
    filePath: '/tmp/test.torrent',
    ...overrides,
  };
}

export function makeSeedState(overrides: Partial<TorrentSeedState> = {}): TorrentSeedState {
  return {
    infoHash: '3031323334353637383930313233343536373839',
    uploaded: 5000,
    downloaded: 0,
    lastAnnounce: 0,
    announceCount: 0,
    ratioRoll: 0.5,
    seedTimeRoll: 0.5,
    ...overrides,
  };
}

export function makeEmulatorState(overrides: Partial<EmulatorState> = {}): EmulatorState {
  return {
    peerId: Buffer.from('-qB5140-aabbccddeeff'),
    key: 'AABB1122',
    announceCount: 0,
    startedAnnouncesSent: 0,
    lastKeyRefresh: Date.now(),
    ...overrides,
  };
}

export function makeAnnounceResponse(overrides: Partial<AnnounceResponse> = {}): AnnounceResponse {
  return {
    interval: 1800,
    seeders: 10,
    leechers: 5,
    peers: [],
    ...overrides,
  };
}

export function makeTorrent(overrides: Partial<TorrentRuntimeState> = {}): TorrentRuntimeState {
  return {
    meta: {
      infoHash: Buffer.from('test-hash-00000000000', 'utf-8'),
      name: 'test-torrent',
      totalSize: 1000000,
      files: [],
      trackers: ['http://tracker.example.com/announce'],
      pieceLength: 262144,
      isPrivate: true,
      filePath: '/tmp/test.torrent',
    },
    seedState: {
      infoHash: 'abcdef1234567890abcdef1234567890abcdef12',
      uploaded: 0,
      downloaded: 0,
      lastAnnounce: 0,
      announceCount: 0,
      ratioRoll: 0.5,
      seedTimeRoll: 0.5,
    },
    peerId: Buffer.alloc(20),
    key: 'old-key',
    currentTracker: 'http://tracker.example.com/announce',
    trackerIndex: 0,
    interval: 1800,
    seeders: 10,
    leechers: 5,
    consecutiveFailures: 0,
    announceCount: 0,
    lastEvent: '',
    active: true,
    seeding: true,
    completed: false,
    lastFailureTransient: false,
    ...overrides,
  };
}

export function makeManagedTorrent(id: string, overrides: Partial<TorrentRuntimeState> = {}): TorrentRuntimeState {
  const infoHash = id.repeat(40).slice(0, 40);
  const base = makeTorrent();
  return makeTorrent({
    meta: {
      ...base.meta,
      infoHash: Buffer.from(infoHash, 'hex'),
      name: `torrent-${id}`,
      filePath: `/tmp/${id}.torrent`,
      totalSize: 1000,
    },
    seedState: { ...base.seedState, infoHash },
    ...overrides,
  });
}
