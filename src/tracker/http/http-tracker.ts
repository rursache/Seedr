import type { AnnounceResponse, RequestHeader } from '../../types/index.js';
import { createLogger } from '../../shared/logger.js';
import { rawGet } from './http-transport.js';
import { decodeAnnounceResponse } from './http-response.js';

const logger = createLogger('http-tracker');

export async function httpAnnounce(
  trackerUrl: string,
  queryString: string,
  headers: RequestHeader[],
  timeout = 30000
): Promise<AnnounceResponse> {
  const separator = trackerUrl.includes('?') ? '&' : '?';
  const fullUrl = `${trackerUrl}${separator}${queryString}`;

  logger.debug({ url: trackerUrl }, 'HTTP announce');

  const headerMap: Record<string, string> = {};
  for (const h of headers) {
    headerMap[h.name] = h.value;
  }

  const response = decodeAnnounceResponse(await rawGet(fullUrl, headerMap, timeout));

  if (!response.failureReason) {
    logger.debug(
      {
        interval: response.interval,
        seeders: response.seeders,
        leechers: response.leechers,
        peerCount: response.peers.length,
      },
      'HTTP announce response'
    );
  }

  return response;
}
