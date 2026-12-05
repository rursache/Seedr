import { readdirSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { TORRENTS_DIR } from '../config/paths.js';
import type { AddTorrentResult, AnnounceEvent, TorrentRuntimeState } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { parseTorrentFile, infoHashToHex } from '../torrents/torrent-parser.js';
import { torrentEntryId } from '../torrents/torrent-identity.js';
import { claimSeedState } from '../config/state-store.js';
import { createEmulatorState } from '../emulation/identity.js';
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

export function addTorrent(ctx: SeedContext, filePath: string): AddTorrentResult {
  try {
    const meta = parseTorrentFile(filePath);
    const infoHash = infoHashToHex(meta.infoHash);
    const id = torrentEntryId(meta);

    if (ctx.torrents.has(id)) {
      logger.debug({ name: meta.name }, 'Torrent already loaded');
      return 'already-loaded';
    }

    if (!ctx.config.allowDuplicateTorrents && isInfoHashLoaded(ctx, infoHash)) {
      logger.warn(
        { name: meta.name, filePath },
        'Torrent is already loaded from another file, enable duplicate torrents to load it again'
      );
      return 'duplicate-info-hash';
    }

    const activeCount = getSlotOccupyingTorrents(ctx).length;
    const active = ctx.config.simultaneousSeed === -1 || activeCount < ctx.config.simultaneousSeed;

    const seedState = claimSeedState(ctx.state, id, infoHash);

    const emulatorState = createEmulatorState(ctx.profile);
    const { peerId, key } = emulatorState;

    const runtimeState: TorrentRuntimeState = {
      id,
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

    ctx.torrents.set(id, runtimeState);
    ctx.emulatorStates.set(id, emulatorState);

    if (ctx.running) {
      ctx.bandwidth.registerTorrent({
        id,
        seeders: 0,
        leechers: 0,
        active,
        eligible: false,
      });

      if (active) {
        ctx.activatedAt.set(id, Date.now());
        ctx.scheduler.schedule(id, 0);
      }
    }

    ctx.emit('torrent:added', { id, infoHash, name: meta.name });
    logger.info({ name: meta.name, hash: infoHash.slice(0, 8), active }, 'Torrent added');

    return 'added';
  } catch (error) {
    logger.error({ filePath, error }, 'Failed to add torrent');
    return 'invalid';
  }
}

function isInfoHashLoaded(ctx: SeedContext, infoHash: string): boolean {
  for (const torrent of ctx.torrents.values()) {
    if (torrent.seedState.infoHash === infoHash) return true;
  }
  return false;
}

export async function removeTorrent(
  ctx: SeedContext,
  id: string,
  deleteFile = false,
  reason?: string
): Promise<void> {
  const torrent = ctx.torrents.get(id);
  if (!torrent) return;
  if (deleteFile) deleteTorrentFile(torrent.meta.filePath, torrent.meta.name);
  const wasOccupyingSlot = torrent.active && !torrent.completed;

  if (ctx.running && torrent.active && torrent.lastEvent !== 'stopped') {
    await ctx.announceForTorrent(id, 'stopped').catch(() => {});
  }

  ctx.scheduler.remove(id);
  ctx.bandwidth.removeTorrent(id);
  ctx.torrents.delete(id);
  ctx.emulatorStates.delete(id);
  ctx.announceLocks.delete(id);
  ctx.activatedAt.delete(id);
  delete ctx.state.torrents[id];

  ctx.emit('torrent:removed', {
    id,
    infoHash: torrent.seedState.infoHash,
    name: torrent.meta.name,
    ...(reason && { reason }),
  });
  logger.info({ name: torrent.meta.name }, 'Torrent removed');

  if (wasOccupyingSlot && ctx.config.simultaneousSeed !== -1) {
    activateNextQueued(ctx);
  }
}

export function findTorrentByPath(ctx: SeedContext, filePath: string): string | null {
  for (const [id, torrent] of ctx.torrents) {
    if (torrent.meta.filePath === filePath) return id;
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
