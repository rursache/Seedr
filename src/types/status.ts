export type GoalPhase = 'ratioAndSeedTime' | 'ratio' | 'seedTime' | 'noGoal' | 'completed' | 'excluded';

import type { TorrentMeta, TorrentRuntimeState } from './torrent.js';

export interface TorrentListItem {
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
  uploadRate: number;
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
  privacyOverride: 'private' | 'public' | null;
}

export interface TorrentStatusView extends Omit<TorrentRuntimeState, 'meta' | 'peerId'> {
  meta: Omit<TorrentMeta, 'infoHash'> & { infoHash: string };
  peerId: string;
  uploadRate: number;
  reportedUploaded: number;
  ratioTarget: number | null;
  ratioTargetOverridden: boolean;
  seedTimeTarget: number | null;
  seedTimeOverridden: boolean;
  skippedPublic: boolean;
  goalReached: boolean;
  goalPhase: GoalPhase;
  deletesAt: number | null;
  privacyOverride: 'private' | 'public' | null;
}

export interface PortCheckNode {
  location: string;
  success: boolean;
  time?: number;
  error?: string;
}

export interface PortCheckResult {
  reachable: boolean;
  nodes: PortCheckNode[];
}

export interface PortCheckStatus {
  checking: boolean;
  result: PortCheckResult | null;
  error: string | null;
}

export interface SeedrStatus {
  running: boolean;
  externalIp: string | null;
  externalIpv6: string | null;
  port: number;
  client: string;
  globalUploadRate: number;
  actualUploadRate: number;
  torrents: TorrentStatusView[];
  uptime: number;
  portCheck: PortCheckStatus;
}
