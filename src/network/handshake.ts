export const BT_PROTOCOL = Buffer.from('BitTorrent protocol');
export const BT_HANDSHAKE_LEN = 68;
const BT_RESERVED = Buffer.alloc(8);
const INFO_HASH_OFFSET = 28;
const PEER_ID_OFFSET = 48;

export interface ConnectionContext {
  getInfoHashes(): Set<string>;
  getPeerId(infoHash: string): Buffer | null;
}

export function parseHandshakeInfoHash(buffer: Buffer): Buffer | null {
  const pstrlen = buffer[0]!;
  const pstr = buffer.subarray(1, 1 + pstrlen);
  if (pstrlen !== BT_PROTOCOL.length || !pstr.equals(BT_PROTOCOL)) return null;
  return buffer.subarray(INFO_HASH_OFFSET, INFO_HASH_OFFSET + 20);
}

export function buildHandshakeReply(infoHash: Buffer, peerId: Buffer): Buffer {
  const response = Buffer.alloc(BT_HANDSHAKE_LEN);
  response[0] = BT_PROTOCOL.length;
  BT_PROTOCOL.copy(response, 1);
  BT_RESERVED.copy(response, 20);
  infoHash.copy(response, INFO_HASH_OFFSET);
  peerId.copy(response, PEER_ID_OFFSET);
  return response;
}

export function resolveHandshakeReply(buffer: Buffer, context: ConnectionContext | null): Buffer | null {
  const infoHash = parseHandshakeInfoHash(buffer);
  if (!infoHash || !context) return null;

  const hex = infoHash.toString('hex');
  if (!context.getInfoHashes().has(hex)) return null;

  const peerId = context.getPeerId(hex);
  return peerId ? buildHandshakeReply(infoHash, peerId) : null;
}
