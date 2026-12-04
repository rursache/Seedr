import type { SeedContext } from './seed-context.js';
import { accrueSeedTime } from './seed-goals.js';
import { refreshCompletion } from './completion.js';
import { releaseFinishedTorrents } from './slot-manager.js';

export function tickSeedGoals(ctx: SeedContext, elapsedMs: number, now = Date.now()): void {
  accrueSeedTime(ctx.torrents.values(), elapsedMs);
  for (const hash of [...ctx.torrents.keys()]) {
    refreshCompletion(ctx, hash, now);
  }
  releaseFinishedTorrents(ctx);
}
