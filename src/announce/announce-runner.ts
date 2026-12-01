import type { AnnounceEvent } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { performAnnounce } from './announcer.js';
import { checkRatioTarget, checkTorrentEligible } from '../engine/eligibility.js';
import { clampAnnounceIntervalMs, getAnnounceRetryDelay, isTransientAnnounceError } from './retry-policy.js';
import { freeCompletedSlot } from '../engine/slot-manager.js';
import type { SeedContext } from '../engine/seed-context.js';

const logger = createLogger('announce-runner');

export function pollScheduler(ctx: SeedContext): void {
  if (!ctx.running) return;

  const dueTasks = ctx.scheduler.getDueTasks();

  for (const task of dueTasks) {
    const torrent = ctx.torrents.get(task.infoHash);
    if (!torrent || !torrent.active) continue;

    const event: AnnounceEvent =
      torrent.lastEvent === '' || torrent.lastEvent === 'stopped' ? 'started' : '';

    ctx.announceForTorrent(task.infoHash, event).catch((err) => {
      logger.error({ infoHash: task.infoHash, error: err }, 'Announce poll error');
    });
  }
}

export function announceForTorrent(
  ctx: SeedContext,
  infoHash: string,
  event: AnnounceEvent
): Promise<void> {
  const prev = ctx.announceLocks.get(infoHash) || Promise.resolve();
  const next = prev.then(() => doAnnounce(ctx, infoHash, event)).catch(() => {});
  ctx.announceLocks.set(infoHash, next);
  return next;
}

async function doAnnounce(ctx: SeedContext, infoHash: string, event: AnnounceEvent): Promise<void> {
  const torrent = ctx.torrents.get(infoHash);
  const emState = ctx.emulatorStates.get(infoHash);
  if (!torrent || !emState) return;

  let uploadDelta = 0;
  if (event !== 'started') {
    const eligible = checkTorrentEligible(ctx.config, torrent);
    if (eligible || event === 'stopped') {
      uploadDelta = ctx.bandwidth.consumeAccumulated(infoHash);
    }
  }

  const result = await performAnnounce({
    meta: torrent.meta,
    seedState: torrent.seedState,
    emulatorState: emState,
    profile: ctx.profile,
    event,
    port: ctx.connection.port,
    uploadDelta,
    ip: ctx.connection.externalIp ?? undefined,
    ipv6: ctx.connection.externalIpv6 ?? undefined,
    trackerIndex: torrent.trackerIndex,
    consecutiveFailures: torrent.consecutiveFailures,
  });

  torrent.trackerIndex = result.trackerIndex;
  torrent.consecutiveFailures = result.consecutiveFailures;
  torrent.currentTracker = result.trackerUrl;
  torrent.peerId = emState.peerId;
  torrent.key = emState.key;

  if (result.success && result.response) {
    torrent.interval = result.response.interval;
    torrent.seeders = result.response.seeders;
    torrent.leechers = result.response.leechers;
    torrent.lastEvent = event;
    torrent.announceCount = torrent.seedState.announceCount;
    torrent.seeding = true;
    torrent.lastFailureTransient = false;

    if (checkRatioTarget(ctx.config, torrent) && !torrent.completed) {
      torrent.completed = true;
      logger.info({ name: torrent.meta.name }, 'Upload ratio target reached');
      ctx.emit('torrent:completed', { infoHash, name: torrent.meta.name });

      if (ctx.config.simultaneousSeed !== -1) {
        freeCompletedSlot(ctx, infoHash);
      }
    }

    ctx.bandwidth.updateTorrent(infoHash, {
      seeders: result.response.seeders,
      leechers: result.response.leechers,
      eligible: checkTorrentEligible(ctx.config, torrent),
    });

    ctx.state.torrents[infoHash] = torrent.seedState;

    ctx.emit('announce:success', {
      infoHash,
      name: torrent.meta.name,
      tracker: result.trackerUrl,
      seeders: result.response.seeders,
      leechers: result.response.leechers,
      uploaded: torrent.seedState.uploaded,
    });
  } else {
    torrent.seeding = false;
    torrent.lastFailureTransient = isTransientAnnounceError(result.error);
    ctx.bandwidth.updateTorrent(infoHash, { eligible: false });

    if (uploadDelta > 0) {
      ctx.bandwidth.restoreAccumulated(infoHash, uploadDelta);
    }

    ctx.emit('announce:failure', {
      infoHash,
      name: torrent.meta.name,
      tracker: result.trackerUrl,
      error: result.error,
    });
  }

  if (event !== 'stopped' && torrent.active) {
    if (result.success) {
      ctx.scheduler.schedule(infoHash, clampAnnounceIntervalMs(torrent.interval));
    } else {
      const retryDelay = getAnnounceRetryDelay(torrent.consecutiveFailures, result.error);
      ctx.scheduler.schedule(infoHash, retryDelay);
    }
  }
}
