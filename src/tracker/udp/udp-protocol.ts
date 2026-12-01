import { randomBytes } from 'node:crypto';
import type { AnnounceResponse, AnnounceEvent } from '../../types/index.js';
import { parseCompactPeers } from '../peers.js';

const CONNECT_MAGIC = BigInt('0x41727101980');
export const ACTION_CONNECT = 0;
export const ACTION_ANNOUNCE = 1;
const ACTION_ERROR = 3;

const UDP_EVENT_MAP: Record<string, number> = {
  '': 0,
  completed: 1,
  started: 2,
  stopped: 3,
};

export function getHostPort(trackerUrl: string): { host: string; port: number } {
  const url = new URL(trackerUrl);
  return {
    host: url.hostname,
    port: parseInt(url.port) || 80,
  };
}

export function buildConnectRequest(): { buffer: Buffer; transactionId: number } {
  const buf = Buffer.alloc(16);
  buf.writeBigInt64BE(CONNECT_MAGIC, 0);
  buf.writeUInt32BE(ACTION_CONNECT, 8);
  const transactionId = randomBytes(4).readUInt32BE(0);
  buf.writeUInt32BE(transactionId, 12);
  return { buffer: buf, transactionId };
}

export function buildAnnounceRequest(
  connectionId: bigint,
  infoHash: Buffer,
  peerId: Buffer,
  downloaded: number,
  left: number,
  uploaded: number,
  event: AnnounceEvent,
  key: number,
  port: number,
  numwant: number
): { buffer: Buffer; transactionId: number } {
  const buf = Buffer.alloc(98);
  const transactionId = randomBytes(4).readUInt32BE(0);

  buf.writeBigInt64BE(connectionId, 0);
  buf.writeUInt32BE(ACTION_ANNOUNCE, 8);
  buf.writeUInt32BE(transactionId, 12);
  infoHash.copy(buf, 16);
  peerId.copy(buf, 36);

  buf.writeBigInt64BE(BigInt(downloaded), 56);
  buf.writeBigInt64BE(BigInt(left), 64);
  buf.writeBigInt64BE(BigInt(uploaded), 72);
  buf.writeUInt32BE(UDP_EVENT_MAP[event] ?? 0, 80);
  buf.writeUInt32BE(0, 84);
  buf.writeUInt32BE(key, 88);
  buf.writeInt32BE(numwant, 92);
  buf.writeUInt16BE(port, 96);

  return { buffer: buf, transactionId };
}

export function parseAnnounceResponse(buf: Buffer): AnnounceResponse {
  if (buf.length < 8) {
    throw new Error('UDP announce response too short');
  }

  const action = buf.readUInt32BE(0);
  if (action === ACTION_ERROR) {
    const message = buf.subarray(8).toString('utf-8');
    return {
      interval: 1800,
      seeders: 0,
      leechers: 0,
      peers: [],
      failureReason: message,
    };
  }

  if (action !== ACTION_ANNOUNCE) {
    throw new Error(`Unexpected UDP action: ${action}`);
  }

  if (buf.length < 20) {
    throw new Error('UDP announce response too short');
  }

  const interval = buf.readUInt32BE(8);
  const leechers = buf.readUInt32BE(12);
  const seeders = buf.readUInt32BE(16);

  return { interval, seeders, leechers, peers: parseCompactPeers(buf, 20) };
}
