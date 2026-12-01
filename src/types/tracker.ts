export type AnnounceEvent = 'started' | 'stopped' | 'completed' | '';

export interface AnnounceRequest {
  infoHash: Buffer;
  peerId: Buffer;
  port: number;
  uploaded: number;
  downloaded: number;
  left: number;
  event: AnnounceEvent;
  numwant: number;
  key: string;
  compact: boolean;
  ip?: string;
  ipv6?: string;
}

export interface PeerInfo {
  ip: string;
  port: number;
}

export interface AnnounceResponse {
  interval: number;
  minInterval?: number;
  seeders: number;
  leechers: number;
  peers: PeerInfo[];
  failureReason?: string;
  warningMessage?: string;
}
