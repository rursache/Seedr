import type { PeerInfo } from '../types/index.js';

const COMPACT_PEER_SIZE = 6;

export function parseCompactPeers(data: Buffer, offset = 0): PeerInfo[] {
  const peers: PeerInfo[] = [];

  for (let i = offset; i + COMPACT_PEER_SIZE <= data.length; i += COMPACT_PEER_SIZE) {
    const ip = `${data[i]}.${data[i + 1]}.${data[i + 2]}.${data[i + 3]}`;
    const port = data.readUInt16BE(i + 4);
    peers.push({ ip, port });
  }

  return peers;
}

export function parseDictPeers(peers: Array<{ ip: Buffer; port: number }>): PeerInfo[] {
  return peers.map((p) => ({
    ip: Buffer.from(p.ip).toString('utf-8'),
    port: p.port,
  }));
}
