export type PrivacyOverride = 'private' | 'public';
export type GoalPhase = 'ratioAndSeedTime' | 'ratio' | 'seedTime' | 'noGoal' | 'completed' | 'excluded';

export interface TorrentInfo {
  infoHash: string;
  name: string;
  fileName: string;
  size: number;
  uploaded: number;
  reportedUploaded: number;
  seedTime: number;
  seeders: number;
  leechers: number;
  active: boolean;
  seeding: boolean;
  completed: boolean;
  lastFailureTransient: boolean;
  tracker: string;
  uploadRate?: number;
  consecutiveFailures: number;
  addedIndex: number;
  ratioTarget: number | null;
  ratioTargetOverridden: boolean;
  seedTimeTarget: number | null;
  seedTimeOverridden: boolean;
  skippedPublic: boolean;
  goalReached: boolean;
  goalPhase: GoalPhase;
  deletesAt: number | null;
  privacyOverride: PrivacyOverride | null;
}

export interface TorrentStatusWire {
  meta?: { infoHash?: string; name?: string; filePath?: string; totalSize?: number };
  seedState?: { infoHash?: string; uploaded?: number; seedTime?: number };
  reportedUploaded?: number;
  seeders?: number;
  leechers?: number;
  active: boolean;
  seeding?: boolean;
  completed?: boolean;
  lastFailureTransient?: boolean;
  currentTracker?: string;
  uploadRate?: number;
  consecutiveFailures?: number;
  ratioTarget?: number | null;
  ratioTargetOverridden?: boolean;
  seedTimeTarget?: number | null;
  seedTimeOverridden?: boolean;
  skippedPublic?: boolean;
  goalReached?: boolean;
  goalPhase?: GoalPhase;
  deletesAt?: number | null;
  privacyOverride?: PrivacyOverride | null;
}

export type TorrentStatus = 'seeding' | 'error' | 'waiting' | 'completed';

export type TorrentStatusFilter = TorrentStatus | null;
