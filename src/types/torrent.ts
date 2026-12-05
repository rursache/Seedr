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
  ratioRoll?: number;
  completedAt?: number;
}

export interface SeedState {
  torrents: Record<string, TorrentSeedState>;
  lastSaved: number;
}

export interface TorrentRuntimeState {
  id: string;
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

export type AddTorrentResult = 'added' | 'already-loaded' | 'duplicate-info-hash' | 'invalid';
