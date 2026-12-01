import type { AnnounceEvent, AnnounceResponse, ClientProfile } from '../types/index.js';
import type { QueryParams } from '../emulation/query-builder.js';
import { buildAnnounceQuery, getRequestHeaders } from '../emulation/query-builder.js';
import { httpAnnounce } from './http/http-tracker.js';
import { udpAnnounce } from './udp/udp-tracker.js';
import { numwantFor } from '../emulation/identity.js';
import { createLogger } from '../shared/logger.js';

const logger = createLogger('tracker-client');

export async function announce(
  trackerUrl: string,
  profile: ClientProfile,
  params: QueryParams,
  event: AnnounceEvent
): Promise<AnnounceResponse> {
  const url = trackerUrl.toLowerCase();

  if (url.startsWith('udp://')) {
    return udpAnnounce(
      trackerUrl,
      params.infoHash,
      params.peerId,
      params.port,
      params.uploaded,
      params.downloaded,
      params.left,
      event,
      params.key,
      numwantFor(profile, event)
    );
  }

  if (url.startsWith('http://') || url.startsWith('https://')) {
    const queryString = buildAnnounceQuery(profile, params, event);
    const headers = getRequestHeaders(profile);
    return httpAnnounce(trackerUrl, queryString, headers);
  }

  logger.warn({ trackerUrl }, 'Unknown tracker protocol');
  throw new Error(`Unsupported tracker protocol: ${trackerUrl}`);
}
