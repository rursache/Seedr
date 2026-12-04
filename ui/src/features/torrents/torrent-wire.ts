import type { TorrentInfo, TorrentStatusWire } from '@/types';

export function fromWire(t: TorrentStatusWire, index: number): TorrentInfo {
  return {
    infoHash: t.seedState?.infoHash || t.meta?.infoHash || '',
    name: t.meta?.name || 'Unknown',
    fileName: (t.meta?.filePath || '').split('/').pop() || '',
    size: t.meta?.totalSize || 0,
    uploaded: t.seedState?.uploaded || 0,
    reportedUploaded: t.reportedUploaded || 0,
    seedTime: t.seedState?.seedTime || 0,
    seeders: t.seeders || 0,
    leechers: t.leechers || 0,
    active: t.active,
    seeding: t.seeding || false,
    completed: t.completed || false,
    lastFailureTransient: t.lastFailureTransient || false,
    tracker: t.currentTracker || '',
    uploadRate: t.uploadRate || 0,
    consecutiveFailures: t.consecutiveFailures || 0,
    addedIndex: index,
    ratioTarget: t.ratioTarget ?? null,
    ratioTargetOverridden: t.ratioTargetOverridden ?? false,
    seedTimeTarget: t.seedTimeTarget ?? null,
    seedTimeOverridden: t.seedTimeOverridden ?? false,
    skippedPublic: t.skippedPublic ?? false,
    goalReached: t.goalReached ?? false,
    goalPhase: t.goalPhase ?? 'ratioAndSeedTime',
    deletesAt: t.deletesAt ?? null,
    privacyOverride: t.privacyOverride ?? null,
  };
}
