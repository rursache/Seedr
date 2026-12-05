import type {
  AnnounceEvent,
  AnnounceResponse,
  ClientProfile,
  EmulatorState,
  TorrentMeta,
  TorrentSeedState,
} from '../types/index.js';
import type { QueryParams } from '../emulation/query-builder.js';
import { numwantFor, refreshIdentity } from '../emulation/identity.js';
import { announce } from '../tracker/tracker-client.js';
import { announcedLocalAddresses } from '../network/local-addresses.js';
import { createLogger } from '../shared/logger.js';
import { advanceOnFailure } from './tracker-failover.js';

const logger = createLogger('announcer');

export interface AnnounceOptions {
  meta: TorrentMeta;
  seedState: TorrentSeedState;
  emulatorState: EmulatorState;
  profile: ClientProfile;
  event: AnnounceEvent;
  port: number;
  uploadDelta: number;
  ip?: string;
  ipv6?: string;
  trackerIndex?: number;
  consecutiveFailures?: number;
}

export interface AnnounceResult {
  success: boolean;
  response?: AnnounceResponse;
  trackerUrl: string;
  error?: string;
  trackerIndex: number;
  consecutiveFailures: number;
}

function failure(
  options: AnnounceOptions,
  trackerUrl: string,
  error: string,
  response?: AnnounceResponse
): AnnounceResult {
  const { meta, trackerIndex = 0, consecutiveFailures = 0 } = options;
  const next = advanceOnFailure({ trackerIndex, consecutiveFailures }, meta.trackers.length);

  if (next.switched) {
    logger.info(
      { torrent: meta.name, newTracker: meta.trackers[next.trackerIndex] },
      'Switching to next tracker after consecutive failures'
    );
  }

  return {
    success: false,
    response,
    trackerUrl,
    error,
    trackerIndex: next.trackerIndex,
    consecutiveFailures: next.consecutiveFailures,
  };
}

export async function performAnnounce(options: AnnounceOptions): Promise<AnnounceResult> {
  const { meta, seedState, emulatorState, profile, event, port, uploadDelta, ip, ipv6 } = options;
  const trackerIndex = options.trackerIndex ?? 0;
  const consecutiveFailures = options.consecutiveFailures ?? 0;

  refreshIdentity(profile, emulatorState, event);

  const uploaded = seedState.uploaded + uploadDelta;
  const trackers = meta.trackers;
  if (trackers.length === 0) {
    return { success: false, error: 'No trackers available', trackerUrl: '', trackerIndex, consecutiveFailures };
  }

  const currentTracker = trackers[trackerIndex % trackers.length]!;

  const params: QueryParams = {
    infoHash: meta.infoHash,
    peerId: emulatorState.peerId,
    port,
    uploaded,
    downloaded: seedState.downloaded,
    left: 0,
    event,
    numwant: numwantFor(profile, event),
    key: emulatorState.key,
    ip,
    ipv6,
    localAddresses: profile.announceLocalAddresses && meta.isPrivate ? announcedLocalAddresses() : undefined,
  };

  let response: AnnounceResponse;
  try {
    response = await announce(currentTracker, profile, params, event);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.warn({ torrent: meta.name, tracker: currentTracker, error: errMsg }, 'Announce failed');
    return failure(options, currentTracker, errMsg);
  }

  if (response.failureReason) {
    logger.warn(
      { torrent: meta.name, tracker: currentTracker, reason: response.failureReason },
      'Tracker returned failure'
    );
    return failure(options, currentTracker, response.failureReason, response);
  }

  seedState.uploaded = uploaded;
  seedState.lastAnnounce = Date.now();
  seedState.announceCount++;
  emulatorState.announceCount++;
  if (event === 'started') {
    emulatorState.startedAnnouncesSent++;
  }

  logger.info(
    {
      torrent: meta.name,
      tracker: currentTracker,
      seeders: response.seeders,
      leechers: response.leechers,
      interval: response.interval,
      uploaded,
    },
    'Announce success'
  );

  return { success: true, response, trackerUrl: currentTracker, trackerIndex, consecutiveFailures: 0 };
}
