import { basename } from 'node:path';
import type { PortCheckStatus, SeedrStatus, TorrentListItem } from '../types/index.js';
import { infoHashToHex } from '../torrents/torrent-parser.js';
import type { SeedContext } from './seed-context.js';
import { ratioTargetFor } from './ratio-target.js';
import { deletionDueAt } from './auto-delete.js';

export interface StatusExtras {
  startTime: number;
  portCheck: PortCheckStatus;
}

export function buildStatus(ctx: SeedContext, extras: StatusExtras): SeedrStatus {
  const torrents = [...ctx.torrents.values()].map((t) => {
    const unreported = ctx.bandwidth.getAccumulated(t.id);
    return {
      ...t,
      meta: { ...t.meta, infoHash: infoHashToHex(t.meta.infoHash) },
      peerId: t.peerId.toString('hex'),
      uploadRate: ctx.bandwidth.getActualTorrentRate(t.id),
      reportedUploaded: t.seedState.uploaded,
      ratioTarget: ratioTargetFor(ctx.config, t.seedState),
      deletesAt: deletionDueAt(ctx.config, t),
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
  return [...ctx.torrents.entries()].map(([id, t], i) => {
    const unreported = ctx.running ? ctx.bandwidth.getAccumulated(id) : 0;
    return {
      id,
      infoHash: t.seedState.infoHash,
      name: t.meta.name,
      fileName: basename(t.meta.filePath),
      size: t.meta.totalSize,
      uploaded: t.seedState.uploaded + unreported,
      reportedUploaded: t.seedState.uploaded,
      seeders: t.seeders,
      leechers: t.leechers,
      active: t.active,
      seeding: t.seeding,
      completed: t.completed,
      lastFailureTransient: t.lastFailureTransient,
      tracker: t.currentTracker,
      uploadRate: ctx.running ? ctx.bandwidth.getActualTorrentRate(id) : 0,
      consecutiveFailures: t.consecutiveFailures,
      addedIndex: i,
      ratioTarget: ratioTargetFor(ctx.config, t.seedState),
      deletesAt: deletionDueAt(ctx.config, t),
    };
  });
}
