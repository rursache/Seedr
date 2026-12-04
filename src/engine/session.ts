import type { AnnounceEvent } from '../types/index.js';
import { saveState } from '../config/state-store.js';
import { setCompleted } from './completion.js';
import { completionReason } from './seed-goals.js';
import type { SeedContext } from './seed-context.js';

export function resetForSession(ctx: SeedContext): void {
  for (const [hash, torrent] of ctx.torrents) {
    torrent.seeding = false;
    torrent.lastEvent = '' as AnnounceEvent;
    torrent.consecutiveFailures = 0;
    torrent.lastFailureTransient = false;
    setCompleted(ctx, hash, completionReason(ctx.config, torrent) !== null);
  }
}

export function registerSessionTorrents(ctx: SeedContext): void {
  for (const [hash, torrent] of ctx.torrents) {
    ctx.bandwidth.registerTorrent({
      infoHash: hash,
      seeders: torrent.seeders,
      leechers: torrent.leechers,
      active: torrent.active,
      eligible: false,
    });
    if (torrent.active) {
      ctx.activatedAt.set(hash, Date.now());
      ctx.scheduler.schedule(hash, 0);
    }
  }
}

export async function announceStoppedForAll(ctx: SeedContext, timeoutMs: number): Promise<void> {
  const stopPromises: Promise<void>[] = [];
  for (const [hash, torrent] of ctx.torrents) {
    if (torrent.active && torrent.lastEvent !== 'stopped') {
      stopPromises.push(ctx.announceForTorrent(hash, 'stopped'));
    }
  }

  if (stopPromises.length === 0) return;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  await Promise.race([Promise.allSettled(stopPromises), timeout]);
  clearTimeout(timer);
}

export function persistState(ctx: SeedContext): void {
  for (const [hash, torrent] of ctx.torrents) {
    ctx.state.torrents[hash] = torrent.seedState;
  }
  saveState(ctx.state);
}
