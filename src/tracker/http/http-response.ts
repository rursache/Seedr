import bencode from 'bencode';
import type { AnnounceResponse, PeerInfo } from '../../types/index.js';
import { parseCompactPeers, parseDictPeers } from '../peers.js';

const DEFAULT_INTERVAL = 1800;

function isBencodedDictionary(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !Buffer.isBuffer(value) &&
    !(value instanceof Uint8Array);
}

function isBytes(value: unknown): value is Uint8Array {
  return Buffer.isBuffer(value) || value instanceof Uint8Array;
}

function toText(value: unknown): string {
  return isBytes(value) ? Buffer.from(value).toString('utf-8') : String(value);
}

function describeNonDictionary(decoded: unknown): string {
  if (decoded === null) return 'empty response';
  if (Array.isArray(decoded)) return 'list response';
  if (typeof decoded === 'number') return 'integer response';
  if (isBytes(decoded)) return 'string response';
  return `${typeof decoded} response`;
}

function parsePeers(raw: unknown): PeerInfo[] {
  if (isBytes(raw)) return parseCompactPeers(Buffer.from(raw));
  if (Array.isArray(raw)) return parseDictPeers(raw as Array<{ ip: Buffer; port: number }>);
  return [];
}

export function decodeAnnounceResponse(body: Buffer): AnnounceResponse {
  const decoded = bencode.decode(body);
  if (!isBencodedDictionary(decoded)) {
    throw new Error(
      `Invalid HTTP tracker response: expected bencoded dictionary, got ${describeNonDictionary(decoded)}`
    );
  }

  if (decoded['failure reason']) {
    return {
      interval: DEFAULT_INTERVAL,
      seeders: 0,
      leechers: 0,
      peers: [],
      failureReason: toText(decoded['failure reason']),
    };
  }

  return {
    interval: (decoded.interval as number) ?? DEFAULT_INTERVAL,
    minInterval: decoded['min interval'] as number | undefined,
    seeders: (decoded.complete as number) ?? 0,
    leechers: (decoded.incomplete as number) ?? 0,
    peers: decoded.peers ? parsePeers(decoded.peers) : [],
    warningMessage: decoded['warning message'] ? toText(decoded['warning message']) : undefined,
  };
}
