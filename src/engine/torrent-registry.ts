import { readdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { TORRENTS_DIR } from '../config/paths.js';
import type {
  AnnounceEvent,
  TorrentRuntimeState,
  TorrentSeedState,
} from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { parseTorrentFile, infoHashToHex } from '../torrents/torrent-parser.js';
import { createEmulatorState } from '../emulation/identity.js';
import { rollRatio } from './ratio-target.js';
import { rollSeedTime } from './seed-time-target.js';
import { shouldSeed } from './tracker-privacy.js';
import { completeTorrent, setCompleted } from './completion.js';
import { activateNextQueued, getSlotOccupyingTorrents } from './slot-manager.js';
import type { SeedContext } from './seed-context.js';

const logger = createLogger('torrent-registry');

export function scanTorrents(ctx: SeedContext): void {
  if (!existsSync(TORRENTS_DIR)) return;

  const files = readdirSync(TORRENTS_DIR).filter((f) => f.endsWith('.torrent'));

  for (const file of files) {
    addTorrent(ctx, join(TORRENTS_DIR, file));
  }

  logger.info({ count: files.length }, 'Scanned torrents directory');
}

export function addTorrent(ctx: SeedContext, filePath: string): boolean {
  try {
    const meta = parseTorrentFile(filePath);
    const hexHash = infoHashToHex(meta.infoHash);

    if (ctx.torrents.has(hexHash)) {
      logger.debug({ name: meta.name }, 'Torrent already loaded');
      return false;
    }

    const seedState = ctx.state.torrents[hexHash] || newSeedState(hexHash);
    seedState.ratioRoll ??= rollRatio();
    seedState.seedTimeRoll ??= rollSeedTime();
    const skipped = !shouldSeed(ctx.config, meta, seedState);

    const activeCount = getSlotOccupyingTorrents(ctx).length;
    const active =
      !skipped && (ctx.config.simultaneousSeed === -1 || activeCount < ctx.config.simultaneousSeed);

    const emulatorState = createEmulatorState(ctx.profile);
    const { peerId, key } = emulatorState;

    const runtimeState: TorrentRuntimeState = {
      meta,
      seedState,
      peerId,
      key,
      currentTracker: meta.trackers[0] || '',
      trackerIndex: 0,
      interval: 1800,
      seeders: 0,
      leechers: 0,
      consecutiveFailures: 0,
      announceCount: seedState.announceCount,
      lastEvent: '' as AnnounceEvent,
      active,
      seeding: false,
      completed: false,
      lastFailureTransient: false,
    };

    ctx.torrents.set(hexHash, runtimeState);
    ctx.emulatorStates.set(hexHash, emulatorState);

    if (ctx.running) {
      ctx.bandwidth.registerTorrent({
        infoHash: hexHash,
        seeders: 0,
        leechers: 0,
        active,
        eligible: false,
      });

      if (active) {
        ctx.activatedAt.set(hexHash, Date.now());
        ctx.scheduler.schedule(hexHash, 0);
      }
    }

    ctx.emit('torrent:added', { infoHash: hexHash, name: meta.name });
    if (skipped) markSkipped(ctx, hexHash);
    logger.info({ name: meta.name, hash: hexHash.slice(0, 8), active }, 'Torrent added');

    return true;
  } catch (error) {
    logger.error({ filePath, error }, 'Failed to add torrent');
    return false;
  }
}

export async function removeTorrent(
  ctx: SeedContext,
  infoHash: string,
  deleteFile = false,
  reason?: string
): Promise<void> {
  const torrent = ctx.torrents.get(infoHash);
  if (!torrent) return;
  if (deleteFile) deleteTorrentFile(torrent.meta.filePath, torrent.meta.name);
  const wasOccupyingSlot = torrent.active && !torrent.completed;

  if (ctx.running && torrent.active && torrent.lastEvent !== 'stopped') {
    await ctx.announceForTorrent(infoHash, 'stopped').catch(() => {});
  }

  ctx.scheduler.remove(infoHash);
  ctx.bandwidth.removeTorrent(infoHash);
  ctx.torrents.delete(infoHash);
  ctx.emulatorStates.delete(infoHash);
  ctx.announceLocks.delete(infoHash);
  ctx.activatedAt.delete(infoHash);
  delete ctx.state.torrents[infoHash];

  ctx.emit('torrent:removed', { infoHash, name: torrent.meta.name, ...(reason && { reason }) });
  logger.info({ name: torrent.meta.name }, 'Torrent removed');

  if (wasOccupyingSlot && ctx.config.simultaneousSeed !== -1) {
    activateNextQueued(ctx);
  }
}

function newSeedState(hexHash: string): TorrentSeedState {
  return { infoHash: hexHash, uploaded: 0, downloaded: 0, lastAnnounce: 0, announceCount: 0, ratioRoll: rollRatio(), seedTimeRoll: rollSeedTime() };
}

function markSkipped(ctx: SeedContext, hash: string): void {
  const alreadyCounting = ctx.torrents.get(hash)?.seedState.goalReachedAt !== undefined;
  if (alreadyCounting) setCompleted(ctx, hash, true);
  else completeTorrent(ctx, hash, 'public');
}

export function findTorrentByPath(ctx: SeedContext, filePath: string): string | null {
  for (const [hash, torrent] of ctx.torrents) {
    if (torrent.meta.filePath === filePath) return hash;
  }
  return null;
}

function deleteTorrentFile(filePath: string, name: string): void {
  try {
    unlinkSync(filePath);
    logger.info({ name, filePath }, 'Torrent file deleted');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    logger.error({ error, filePath }, 'Failed to delete the torrent file');
    throw error;
  }
}
