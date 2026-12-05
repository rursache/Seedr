import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { CLIENTS_DIR } from '../config/paths.js';
import { saveConfig } from '../config/config-store.js';
import type { AppConfig } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { loadClientProfile } from '../emulation/profile-loader.js';
import { generateKey, generatePeerId } from '../emulation/generators.js';
import { checkRatioTarget, checkTorrentEligible } from './eligibility.js';
import { setCompleted } from './completion.js';
import { ratioRangeIssue } from '../config/ratio-range.js';
import type { SeedContext } from './seed-context.js';

const logger = createLogger('config-updater');

async function restartConnectionWithRollback(
  ctx: SeedContext,
  oldPort: number,
  newPort: number
): Promise<void> {
  await ctx.connection.stop();

  try {
    await ctx.connection.start(newPort);
    ctx.connection.setContext(ctx.createConnectionContext());
    logger.info({ port: ctx.connection.port }, 'Port changed, connection handler restarted');
    ctx.runPortCheck();
  } catch (err) {
    try {
      await ctx.connection.start(oldPort);
      ctx.connection.setContext(ctx.createConnectionContext());
      logger.warn({ port: oldPort }, 'Restored previous port after failed port change');
    } catch (rollbackErr) {
      logger.error(
        { err: rollbackErr, port: oldPort },
        'Failed to restore previous port after port change error'
      );
    }
    throw err;
  }
}

export async function updateConfig(
  ctx: SeedContext,
  updates: Partial<AppConfig>
): Promise<AppConfig> {
  const oldConfig = { ...ctx.config };
  const oldClient = oldConfig.client;
  const oldPort = oldConfig.port;
  const nextConfig = { ...oldConfig, ...updates };
  const ratioIssue = ratioRangeIssue(nextConfig);
  if (ratioIssue) throw new Error(ratioIssue);
  const clientChanged = !!updates.client && updates.client !== oldClient;
  let nextProfile = ctx.profile;
  const regeneratedStates = new Map<string, { peerId: Buffer; key: string }>();

  if (clientChanged) {
    const clientPath = join(CLIENTS_DIR, nextConfig.client);
    if (!existsSync(clientPath)) {
      throw new Error(`Client profile not found: ${nextConfig.client}`);
    }

    nextProfile = loadClientProfile(clientPath);

    for (const [id] of ctx.emulatorStates) {
      regeneratedStates.set(id, {
        peerId: generatePeerId(nextProfile.peerIdGenerator),
        key: generateKey(nextProfile.keyGenerator),
      });
    }
  }

  if (updates.port !== undefined && updates.port !== oldPort && ctx.running) {
    await restartConnectionWithRollback(ctx, oldPort, nextConfig.port);
  }

  ctx.config = nextConfig;

  if (clientChanged) {
    ctx.profile = nextProfile;
    for (const [id, emState] of ctx.emulatorStates) {
      const regenerated = regeneratedStates.get(id);
      if (!regenerated) continue;
      emState.peerId = regenerated.peerId;
      emState.key = regenerated.key;
      const torrent = ctx.torrents.get(id);
      if (torrent) {
        torrent.peerId = regenerated.peerId;
        torrent.key = regenerated.key;
      }
    }
  }

  if (updates.minUploadRate !== undefined || updates.maxUploadRate !== undefined) {
    ctx.bandwidth.updateRates(nextConfig.minUploadRate, nextConfig.maxUploadRate);
  }

  if (updates.simultaneousSeed !== undefined) {
    ctx.rebalanceActiveTorrents();
  }

  if (
    (updates.seedRotationInterval !== undefined || updates.simultaneousSeed !== undefined) &&
    ctx.running
  ) {
    ctx.startRotationTimer();
  }

  if (updates.uploadRatioTarget !== undefined || updates.maxRatioTarget !== undefined) {
    for (const [id, torrent] of ctx.torrents) {
      const completed = checkRatioTarget(ctx.config, torrent);
      if (setCompleted(torrent, completed)) {
        logger.info(
          { name: torrent.meta.name, completed },
          completed
            ? 'Torrent completed by ratio target update'
            : 'Torrent un-completed by ratio target update'
        );
      }
      ctx.bandwidth.updateTorrent(id, { eligible: checkTorrentEligible(ctx.config, torrent) });
    }
    ctx.rebalanceActiveTorrents();
  }

  if (
    updates.keepTorrentWithZeroLeechers !== undefined ||
    updates.skipIfNoPeers !== undefined ||
    updates.minLeechers !== undefined ||
    updates.minSeeders !== undefined
  ) {
    for (const [id, torrent] of ctx.torrents) {
      ctx.bandwidth.updateTorrent(id, { eligible: checkTorrentEligible(ctx.config, torrent) });
    }
  }

  saveConfig(nextConfig);

  ctx.emit('config:updated', nextConfig);
  return { ...nextConfig };
}
