import type { AnnounceEvent } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { performAnnounce } from './announcer.js';
import { checkRatioTarget, checkTorrentEligible } from '../engine/eligibility.js';
import { clampAnnounceIntervalMs, getAnnounceRetryDelay, isTransientAnnounceError } from './retry-policy.js';
import { freeCompletedSlot } from '../engine/slot-manager.js';
import { setCompleted } from '../engine/completion.js';
import type { SeedContext } from '../engine/seed-context.js';

const logger = createLogger('announce-runner');

export function pollScheduler(ctx: SeedContext): void {
  if (!ctx.running) return;

  const dueTasks = ctx.scheduler.getDueTasks();

  for (const task of dueTasks) {
    const torrent = ctx.torrents.get(task.id);
    if (!torrent || !torrent.active) continue;

    const event: AnnounceEvent =
      torrent.lastEvent === '' || torrent.lastEvent === 'stopped' ? 'started' : '';

    ctx.announceForTorrent(task.id, event).catch((err) => {
      logger.error({ id: task.id, error: err }, 'Announce poll error');
    });
  }
}

export function announceForTorrent(
  ctx: SeedContext,
  id: string,
  event: AnnounceEvent
): Promise<void> {
  const prev = ctx.announceLocks.get(id) || Promise.resolve();
  const next = prev.then(() => doAnnounce(ctx, id, event)).catch(() => {});
  ctx.announceLocks.set(id, next);
  return next;
}

async function doAnnounce(ctx: SeedContext, id: string, event: AnnounceEvent): Promise<void> {
  const torrent = ctx.torrents.get(id);
  const emState = ctx.emulatorStates.get(id);
  if (!torrent || !emState) return;

  let uploadDelta = 0;
  if (event !== 'started') {
    const eligible = checkTorrentEligible(ctx.config, torrent);
    if (eligible || event === 'stopped') {
      uploadDelta = ctx.bandwidth.consumeAccumulated(id);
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
      setCompleted(torrent, true);
      logger.info({ name: torrent.meta.name }, 'Upload ratio target reached');
      ctx.emit('torrent:completed', { id, infoHash: torrent.seedState.infoHash, name: torrent.meta.name });

      if (ctx.config.simultaneousSeed !== -1) {
        freeCompletedSlot(ctx, id);
      }
    }

    ctx.bandwidth.updateTorrent(id, {
      seeders: result.response.seeders,
      leechers: result.response.leechers,
      eligible: checkTorrentEligible(ctx.config, torrent),
    });

    ctx.state.torrents[id] = torrent.seedState;

    ctx.emit('announce:success', {
      id,
      infoHash: torrent.seedState.infoHash,
      name: torrent.meta.name,
      tracker: result.trackerUrl,
      seeders: result.response.seeders,
      leechers: result.response.leechers,
      uploaded: torrent.seedState.uploaded,
    });
  } else {
    torrent.seeding = false;
    torrent.lastFailureTransient = isTransientAnnounceError(result.error);
    ctx.bandwidth.updateTorrent(id, { eligible: false });

    if (uploadDelta > 0) {
      ctx.bandwidth.restoreAccumulated(id, uploadDelta);
    }

    ctx.emit('announce:failure', {
      id,
      infoHash: torrent.seedState.infoHash,
      name: torrent.meta.name,
      tracker: result.trackerUrl,
      error: result.error,
    });
  }

  if (event !== 'stopped' && torrent.active) {
    if (result.success) {
      ctx.scheduler.schedule(id, clampAnnounceIntervalMs(torrent.interval));
    } else {
      const retryDelay = getAnnounceRetryDelay(torrent.consecutiveFailures, result.error);
      ctx.scheduler.schedule(id, retryDelay);
    }
  }
}
