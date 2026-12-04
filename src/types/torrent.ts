import type { AnnounceEvent } from './tracker.js';

export interface TorrentFile {
  path: string;
  length: number;
}

export interface TorrentMeta {
  infoHash: Buffer;
  name: string;
  totalSize: number;
  files: TorrentFile[];
  trackers: string[];
  pieceLength: number;
  isPrivate: boolean;
  filePath: string;
}

export interface TorrentSeedState {
  infoHash: string;
  uploaded: number;
  downloaded: number;
  lastAnnounce: number;
  announceCount: number;
  ratioRoll: number;
  ratioTargetOverride?: number;
  seedTime?: number;
  goalReachedAt?: number;
  seedTimeRoll: number;
  seedTimeOverride?: number;
  privacyOverride?: 'private' | 'public';
}

export interface SeedState {
  torrents: Record<string, TorrentSeedState>;
  lastSaved: number;
}

export interface TorrentRuntimeState {
  meta: TorrentMeta;
  seedState: TorrentSeedState;
  peerId: Buffer;
  key: string;
  currentTracker: string;
  trackerIndex: number;
  interval: number;
  seeders: number;
  leechers: number;
  consecutiveFailures: number;
  announceCount: number;
  lastEvent: AnnounceEvent;
  active: boolean;
  seeding: boolean;
  completed: boolean;
  lastFailureTransient: boolean;
}
