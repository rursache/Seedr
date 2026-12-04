import { basename } from 'node:path';
import type { PortCheckStatus, SeedrStatus, TorrentListItem, TorrentRuntimeState } from '../types/index.js';
import { infoHashToHex } from '../torrents/torrent-parser.js';
import type { SeedContext } from './seed-context.js';
import { resolveRatioTarget } from './ratio-target.js';
import { resolveSeedTimeTarget } from './seed-time-target.js';
import { shouldSeed } from './tracker-privacy.js';
import { goalPhase, isGoalReached } from './seed-goals.js';
import { deletionDueAt } from './auto-delete.js';

export interface StatusExtras {
  startTime: number;
  portCheck: PortCheckStatus;
}

function ratioGoalView(ctx: SeedContext, torrent: TorrentRuntimeState) {
  return {
    ratioTarget: resolveRatioTarget(ctx.config, torrent.seedState),
    ratioTargetOverridden: torrent.seedState.ratioTargetOverride !== undefined,
    seedTimeTarget: resolveSeedTimeTarget(ctx.config, torrent.seedState),
    seedTimeOverridden: torrent.seedState.seedTimeOverride !== undefined,
    skippedPublic: !shouldSeed(ctx.config, torrent.meta, torrent.seedState),
    goalReached: isGoalReached(ctx.config, torrent),
    goalPhase: goalPhase(ctx.config, torrent),
    deletesAt: deletionDueAt(ctx.config, torrent),
    privacyOverride: torrent.seedState.privacyOverride ?? null,
  };
}

export function buildStatus(ctx: SeedContext, extras: StatusExtras): SeedrStatus {
  const torrents = [...ctx.torrents.values()].map((t) => {
    const hexHash = infoHashToHex(t.meta.infoHash);
    const unreported = ctx.bandwidth.getAccumulated(hexHash);
    return {
      ...t,
      meta: { ...t.meta, infoHash: hexHash },
      peerId: t.peerId.toString('hex'),
      uploadRate: ctx.bandwidth.getActualTorrentRate(hexHash),
      reportedUploaded: t.seedState.uploaded,
      ...ratioGoalView(ctx, t),
      seedState: {
        ...t.seedState,
        uploaded: t.seedState.uploaded + unreported,
      },
    };
  });

  return {
    running: ctx.running,
    externalIp: ctx.connection.externalIp,
    externalIpv6: ctx.connection.externalIpv6,
    port: ctx.connection.port,
    client: ctx.config.client,
    globalUploadRate: ctx.bandwidth.getGlobalRate(),
    actualUploadRate: ctx.bandwidth.getActualRate(),
    torrents,
    uptime: ctx.running ? Date.now() - extras.startTime : 0,
    portCheck: extras.portCheck,
  };
}

export function buildTorrentList(ctx: SeedContext): TorrentListItem[] {
  return [...ctx.torrents.entries()].map(([hash, t], i) => {
    const unreported = ctx.running ? ctx.bandwidth.getAccumulated(hash) : 0;
    return {
      infoHash: hash,
      name: t.meta.name,
      fileName: basename(t.meta.filePath),
      size: t.meta.totalSize,
      uploaded: t.seedState.uploaded + unreported,
      reportedUploaded: t.seedState.uploaded,
      seedTime: t.seedState.seedTime ?? 0,
      seeders: t.seeders,
      leechers: t.leechers,
      active: t.active,
      seeding: t.seeding,
      completed: t.completed,
      lastFailureTransient: t.lastFailureTransient,
      tracker: t.currentTracker,
      uploadRate: ctx.running ? ctx.bandwidth.getActualTorrentRate(hash) : 0,
      consecutiveFailures: t.consecutiveFailures,
      addedIndex: i,
      ...ratioGoalView(ctx, t),
    };
  });
}
