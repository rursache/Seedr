import type { AnnounceEvent, TorrentRuntimeState } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { isRotationEligible } from './eligibility.js';
import type { SeedContext } from './seed-context.js';

const logger = createLogger('slot-manager');

type TorrentEntry = [string, TorrentRuntimeState];

export function getSlotOccupyingTorrents(ctx: SeedContext): TorrentEntry[] {
  return [...ctx.torrents.entries()].filter(([_, t]) => t.active && !t.completed);
}

export function getQueuedTorrents(ctx: SeedContext): TorrentEntry[] {
  return [...ctx.torrents.entries()].filter(([_, t]) => !t.active && !t.completed);
}

export function activateTorrent(ctx: SeedContext, id: string): void {
  const torrent = ctx.torrents.get(id);
  if (!torrent || torrent.active) return;

  torrent.active = true;
  torrent.seeding = false;
  torrent.lastEvent = '' as AnnounceEvent;
  torrent.consecutiveFailures = 0;
  torrent.lastFailureTransient = false;
  ctx.activatedAt.set(id, Date.now());

  if (ctx.running) {
    ctx.bandwidth.updateTorrent(id, { active: true, eligible: false });
    ctx.scheduler.schedule(id, 0);
  }
}

export function deactivateTorrent(ctx: SeedContext, id: string): void {
  const torrent = ctx.torrents.get(id);
  if (!torrent || !torrent.active) return;

  torrent.active = false;
  ctx.activatedAt.delete(id);

  if (ctx.running) {
    ctx.bandwidth.updateTorrent(id, { active: false, eligible: false });
    ctx.scheduler.remove(id);

    if (torrent.lastEvent !== 'stopped' && torrent.seeding) {
      ctx.announceForTorrent(id, 'stopped').catch(() => {});
    }
  }
}

export function rebalanceActiveTorrents(ctx: SeedContext): void {
  const active = getSlotOccupyingTorrents(ctx);
  const inactive = getQueuedTorrents(ctx);
  const limit = ctx.config.simultaneousSeed;

  if (limit === -1) {
    for (const [id] of inactive) {
      activateTorrent(ctx, id);
    }
  } else if (limit > 0 && active.length > limit) {
    const excess = active.slice(limit);
    for (const [id] of excess) {
      deactivateTorrent(ctx, id);
    }
  } else if (limit > 0 && active.length < limit && inactive.length > 0) {
    const slotsAvailable = limit - active.length;
    const toActivate = inactive.slice(0, slotsAvailable);
    for (const [id] of toActivate) {
      activateTorrent(ctx, id);
    }
  }
}

export function activateNextQueued(ctx: SeedContext): void {
  const inactive = getQueuedTorrents(ctx);
  if (inactive.length === 0) return;

  const [id, torrent] = inactive[0]!;
  activateTorrent(ctx, id);
  logger.info({ activated: torrent.meta.name }, 'Queued torrent activated');
}

export function freeCompletedSlot(ctx: SeedContext, id: string): void {
  const inactive = getQueuedTorrents(ctx);
  if (inactive.length === 0) return;

  const completed = ctx.torrents.get(id);
  deactivateTorrent(ctx, id);

  const [nextId, nextTorrent] = inactive[0]!;
  activateTorrent(ctx, nextId);

  logger.info(
    { completed: completed?.meta.name, activated: nextTorrent.meta.name },
    'Slot freed on ratio completion'
  );
}

export function rotateTorrents(ctx: SeedContext): void {
  if (!ctx.running) return;
  if (ctx.config.simultaneousSeed === -1) return;

  const inactive = [...ctx.torrents.entries()].filter(([_, t]) => !t.active);
  if (inactive.length === 0) return;

  const active = getSlotOccupyingTorrents(ctx)
    .sort((a, b) => (ctx.activatedAt.get(a[0]) || 0) - (ctx.activatedAt.get(b[0]) || 0));

  if (active.length === 0) return;

  const candidate = inactive.find(([_, t]) => isRotationEligible(ctx.config, t));
  if (!candidate) return;

  const [outgoingId, outgoingTorrent] = active[0]!;
  const [incomingId, incomingTorrent] = candidate;

  deactivateTorrent(ctx, outgoingId);
  activateTorrent(ctx, incomingId);

  logger.info(
    { deactivated: outgoingTorrent.meta.name, activated: incomingTorrent.meta.name },
    'Torrent rotated'
  );
}
