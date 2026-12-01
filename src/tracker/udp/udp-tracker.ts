import dgram from 'node:dgram';
import type { AnnounceResponse, AnnounceEvent } from '../../types/index.js';
import { createLogger } from '../../shared/logger.js';
import {
  ACTION_CONNECT,
  buildAnnounceRequest,
  buildConnectRequest,
  getHostPort,
  parseAnnounceResponse,
} from './udp-protocol.js';
import { retransmitTimeout, sendAndReceive } from './udp-transport.js';
import { cacheConnection, getCachedConnection } from './connection-cache.js';

const logger = createLogger('udp-tracker');

async function udpConnect(
  socket: dgram.Socket,
  host: string,
  port: number,
  maxRetries: number
): Promise<bigint> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const { buffer, transactionId } = buildConnectRequest();

    try {
      const response = await sendAndReceive(
        socket,
        buffer,
        host,
        port,
        transactionId,
        retransmitTimeout(attempt)
      );

      if (response.readUInt32BE(0) !== ACTION_CONNECT || response.length < 16) {
        throw new Error('Invalid connect response');
      }

      return response.readBigInt64BE(8);
    } catch {
      if (attempt >= maxRetries) {
        throw new Error(`UDP connect failed after ${maxRetries + 1} attempts`);
      }
      logger.debug({ attempt: attempt + 1 }, 'UDP connect retry');
    }
  }

  throw new Error('UDP connect failed');
}

export async function udpAnnounce(
  trackerUrl: string,
  infoHash: Buffer,
  peerId: Buffer,
  port: number,
  uploaded: number,
  downloaded: number,
  left: number,
  event: AnnounceEvent,
  key: string,
  numwant: number,
  maxRetries = 4
): Promise<AnnounceResponse> {
  const { host, port: trackerPort } = getHostPort(trackerUrl);
  const cacheKey = `${host}:${trackerPort}`;

  logger.debug({ host, port: trackerPort }, 'UDP announce');

  const socket = dgram.createSocket('udp4');
  socket.on('error', (err) => {
    logger.debug({ err: err.message }, 'UDP socket error');
  });

  try {
    let connectionId = getCachedConnection(cacheKey);
    if (connectionId === null) {
      connectionId = await udpConnect(socket, host, trackerPort, maxRetries);
      cacheConnection(cacheKey, connectionId);
    }

    const keyNum = parseInt(key, 16) || 0;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const { buffer, transactionId } = buildAnnounceRequest(
        connectionId,
        infoHash,
        peerId,
        downloaded,
        left,
        uploaded,
        event,
        keyNum,
        port,
        numwant
      );

      try {
        const response = await sendAndReceive(
          socket,
          buffer,
          host,
          trackerPort,
          transactionId,
          retransmitTimeout(attempt)
        );

        const result = parseAnnounceResponse(response);

        logger.debug(
          { interval: result.interval, seeders: result.seeders, leechers: result.leechers },
          'UDP announce response'
        );

        return result;
      } catch {
        if (attempt >= maxRetries) {
          throw new Error(`UDP announce failed after ${maxRetries + 1} attempts`);
        }
        logger.debug({ attempt: attempt + 1 }, 'UDP announce retry');
      }
    }

    throw new Error('UDP announce failed');
  } finally {
    socket.close();
  }
}
