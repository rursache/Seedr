import { basename } from 'node:path';
import type { GoalPhase, SeedrStatus, TorrentListItem, TorrentStatusView } from '../types/index.js';
import { MOCK_TORRENTS, type MockTorrent } from './fixtures.js';

const DEMO_ANNOUNCE_INTERVAL_MS = 30 * 60 * 1000;
const DEMO_PHASES: GoalPhase[] = ['ratioAndSeedTime', 'ratio', 'seedTime', 'ratioAndSeedTime', 'excluded', 'ratioAndSeedTime'];

function demoGoalPhase(mock: MockTorrent, index: number): GoalPhase {
  if (mock.completed && index !== 2) return 'completed';
  return DEMO_PHASES[index % DEMO_PHASES.length]!;
}

function randomHex(len: number): string {
  const chars = '0123456789abcdef';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * 16)];
  return s;
}

function demoRatioTarget(mock: MockTorrent, index: number): number {
  const ratio = mock.uploaded / mock.size;
  const target = mock.completed ? ratio : ratio + 0.5 + ((index * 0.37) % 1);
  return Math.floor(target * 100) / 100;
}

function buildTorrentState(mock: MockTorrent, index: number): TorrentStatusView {
  const infoHash = randomHex(40);
  return {
    meta: {
      infoHash,
      name: mock.name,
      totalSize: mock.size,
      files: [{ path: mock.name, length: mock.size }],
      trackers: [mock.tracker],
      pieceLength: 16384,
      isPrivate: true,
      filePath: `/data/torrents/${mock.fileName}`,
    },
    seedState: {
      infoHash,
      uploaded: mock.uploaded,
      downloaded: mock.size,
      lastAnnounce: Date.now() - (index * 120_000),
      announceCount: mock.announceCount,
      ratioRoll: (index % 5) / 4,
      seedTimeRoll: (index % 3) / 2,
      seedTime: mock.announceCount * DEMO_ANNOUNCE_INTERVAL_MS,
    },
    peerId: Buffer.from(`-qB5140-${randomHex(12)}`).toString('hex'),
    key: randomHex(8),
    currentTracker: mock.tracker,
    trackerIndex: 0,
    interval: 1800,
    seeders: mock.seeders,
    leechers: mock.leechers,
    consecutiveFailures: mock.consecutiveFailures,
    announceCount: mock.announceCount,
    lastEvent: '' as const,
    active: mock.active,
    seeding: mock.seeding,
    completed: mock.completed,
    lastFailureTransient: mock.lastFailureTransient ?? false,
    uploadRate: mock.uploadRate,
    reportedUploaded: mock.reportedUploaded,
    ratioTarget: demoRatioTarget(mock, index),
    ratioTargetOverridden: index === 1,
    seedTimeTarget: index === 2 ? 120 : 72 + ((index % 3) / 2) * 96,
    seedTimeOverridden: index === 2,
    skippedPublic: demoGoalPhase(mock, index) === 'excluded',
    goalReached: mock.completed && index !== 2,
    goalPhase: demoGoalPhase(mock, index),
    deletesAt: mock.completed && index !== 2 ? Date.now() + 2.5 * 86_400_000 : null,
    privacyOverride: null,
  };
}

let cachedStatus: SeedrStatus | null = null;

export function getDemoStatus(): SeedrStatus {
  if (cachedStatus) return cachedStatus;

  const torrents = MOCK_TORRENTS.map((m, i) => buildTorrentState(m, i));

  cachedStatus = {
    running: true,
    externalIp: '203.0.113.42',
    externalIpv6: '2001:db8:85a3::8a2e:370:7334',
    port: 51413,
    client: 'qbittorrent-5.1.0',
    globalUploadRate: 500,
    actualUploadRate: torrents.reduce((sum, t) => sum + t.uploadRate, 0),
    torrents,
    uptime: 864_000_000,
    portCheck: {
      checking: false,
      result: {
        reachable: true,
        nodes: [
          { location: 'US East', success: true, time: 42 },
          { location: 'EU West', success: true, time: 78 },
        ],
      },
      error: null,
    },
  };

  return cachedStatus;
}

export function getDemoTorrentList(): TorrentListItem[] {
  return getDemoStatus().torrents.map((t, i) => ({
    infoHash: t.seedState.infoHash,
    name: t.meta.name,
    fileName: basename(t.meta.filePath),
    size: t.meta.totalSize,
    uploaded: t.seedState.uploaded,
    reportedUploaded: t.reportedUploaded,
    seedTime: t.seedState.seedTime ?? 0,
    seeders: t.seeders,
    leechers: t.leechers,
    active: t.active,
    seeding: t.seeding,
    completed: t.completed,
    lastFailureTransient: t.lastFailureTransient,
    tracker: t.currentTracker,
    uploadRate: t.uploadRate,
    consecutiveFailures: t.consecutiveFailures,
    addedIndex: i,
    ratioTarget: t.ratioTarget,
    ratioTargetOverridden: t.ratioTargetOverridden,
    seedTimeTarget: t.seedTimeTarget,
    seedTimeOverridden: t.seedTimeOverridden,
    skippedPublic: t.skippedPublic,
    goalReached: t.goalReached,
    goalPhase: t.goalPhase,
    deletesAt: t.deletesAt,
    privacyOverride: t.privacyOverride,
  }));
}
