import type { AnnounceEvent, TorrentRuntimeState } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { isRotationEligible } from './eligibility.js';
import { isGoalReached, isSkippedPublic } from './seed-goals.js';
import type { SeedContext } from './seed-context.js';

const logger = createLogger('slot-manager');

type TorrentEntry = [string, TorrentRuntimeState];

export function getSlotOccupyingTorrents(ctx: SeedContext): TorrentEntry[] {
  return [...ctx.torrents.entries()].filter(([_, t]) => t.active && !t.completed);
}

export function getQueuedTorrents(ctx: SeedContext): TorrentEntry[] {
  return [...ctx.torrents.entries()].filter(([_, t]) => !t.active && !t.completed);
}

export function activateTorrent(ctx: SeedContext, hash: string): void {
  const torrent = ctx.torrents.get(hash);
  if (!torrent || torrent.active) return;

  torrent.active = true;
  torrent.seeding = false;
  torrent.lastEvent = '' as AnnounceEvent;
  torrent.consecutiveFailures = 0;
  torrent.lastFailureTransient = false;
  ctx.activatedAt.set(hash, Date.now());

  if (ctx.running) {
    ctx.bandwidth.updateTorrent(hash, { active: true, eligible: false });
    ctx.scheduler.schedule(hash, 0);
  }
}

export function deactivateTorrent(ctx: SeedContext, hash: string): void {
  const torrent = ctx.torrents.get(hash);
  if (!torrent || !torrent.active) return;

  torrent.active = false;
  ctx.activatedAt.delete(hash);

  if (ctx.running) {
    ctx.bandwidth.updateTorrent(hash, { active: false, eligible: false });
    ctx.scheduler.remove(hash);

    if (torrent.lastEvent !== 'stopped' && torrent.seeding) {
      ctx.announceForTorrent(hash, 'stopped').catch(() => {});
    }
  }
}

export function rebalanceActiveTorrents(ctx: SeedContext): void {
  const active = getSlotOccupyingTorrents(ctx);
  const inactive = getQueuedTorrents(ctx);
  const limit = ctx.config.simultaneousSeed;

  if (limit === -1) {
    for (const [hash] of inactive) {
      activateTorrent(ctx, hash);
    }
  } else if (limit > 0 && active.length > limit) {
    const excess = active.slice(limit);
    for (const [hash] of excess) {
      deactivateTorrent(ctx, hash);
    }
  } else if (limit > 0 && active.length < limit && inactive.length > 0) {
    const slotsAvailable = limit - active.length;
    const toActivate = inactive.slice(0, slotsAvailable);
    for (const [hash] of toActivate) {
      activateTorrent(ctx, hash);
    }
  }

  activateTorrentsOwingSeedTime(ctx);
  releaseSkippedTorrents(ctx);
  releaseFinishedTorrents(ctx);
}

export function activateNextQueued(ctx: SeedContext): void {
  const inactive = getQueuedTorrents(ctx);
  if (inactive.length === 0) return;

  const [hash, torrent] = inactive[0]!;
  activateTorrent(ctx, hash);
  logger.info({ activated: torrent.meta.name }, 'Queued torrent activated');
}

export function activateTorrentsOwingSeedTime(ctx: SeedContext): void {
  for (const [hash, torrent] of ctx.torrents) {
    if (!torrent.active && torrent.completed && !isGoalReached(ctx.config, torrent)) {
      activateTorrent(ctx, hash);
    }
  }
}

export function releaseSkippedTorrents(ctx: SeedContext): void {
  for (const [hash, torrent] of ctx.torrents) {
    if (torrent.active && isSkippedPublic(ctx.config, torrent)) deactivateTorrent(ctx, hash);
  }
}

export function releaseFinishedTorrents(ctx: SeedContext): void {
  const limit = ctx.config.simultaneousSeed;
  if (limit === -1) return;

  const activeCount = [...ctx.torrents.values()].filter((t) => t.active).length;
  const finished = [...ctx.torrents.entries()]
    .filter(([_, t]) => t.active && isGoalReached(ctx.config, t))
    .sort((a, b) => (a[1].seedState.goalReachedAt ?? 0) - (b[1].seedState.goalReachedAt ?? 0));

  for (const [hash, torrent] of finished.slice(0, Math.max(0, activeCount - limit))) {
    deactivateTorrent(ctx, hash);
    logger.info({ name: torrent.meta.name }, 'Finished torrent released');
  }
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

  const [outgoingHash, outgoingTorrent] = active[0]!;
  const [incomingHash, incomingTorrent] = candidate;

  deactivateTorrent(ctx, outgoingHash);
  activateTorrent(ctx, incomingHash);

  logger.info(
    { deactivated: outgoingTorrent.meta.name, activated: incomingTorrent.meta.name },
    'Torrent rotated'
  );
}
