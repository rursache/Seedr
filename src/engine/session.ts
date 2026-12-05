import type { AnnounceEvent } from '../types/index.js';
import { saveState } from '../config/state-store.js';
import { checkRatioTarget } from './eligibility.js';
import { setCompleted } from './completion.js';
import type { SeedContext } from './seed-context.js';

export function resetForSession(ctx: SeedContext): void {
  for (const torrent of ctx.torrents.values()) {
    torrent.seeding = false;
    torrent.lastEvent = '' as AnnounceEvent;
    torrent.consecutiveFailures = 0;
    torrent.lastFailureTransient = false;
    setCompleted(torrent, checkRatioTarget(ctx.config, torrent));
  }
}

export function registerSessionTorrents(ctx: SeedContext): void {
  for (const [id, torrent] of ctx.torrents) {
    ctx.bandwidth.registerTorrent({
      id,
      seeders: torrent.seeders,
      leechers: torrent.leechers,
      active: torrent.active,
      eligible: false,
    });
    if (torrent.active) {
      ctx.activatedAt.set(id, Date.now());
      ctx.scheduler.schedule(id, 0);
    }
  }
}

export async function announceStoppedForAll(ctx: SeedContext, timeoutMs: number): Promise<void> {
  const stopPromises: Promise<void>[] = [];
  for (const [id, torrent] of ctx.torrents) {
    if (torrent.active && torrent.lastEvent !== 'stopped') {
      stopPromises.push(ctx.announceForTorrent(id, 'stopped'));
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
  for (const [id, torrent] of ctx.torrents) {
    ctx.state.torrents[id] = torrent.seedState;
  }
  saveState(ctx.state);
}
