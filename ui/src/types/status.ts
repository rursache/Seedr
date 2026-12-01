import type { TorrentStatusWire } from './torrent';

export interface PortCheckNode {
  location: string;
  success: boolean;
  time?: number;
  error?: string;
}

export interface PortCheckStatus {
  checking: boolean;
  result: { reachable: boolean; nodes: PortCheckNode[] } | null;
  error: string | null;
}

export interface SeedrState {
  running: boolean;
  externalIp: string | null;
  externalIpv6: string | null;
  port: number;
  client: string;
  globalUploadRate: number;
  actualUploadRate: number;
  torrents: TorrentStatusWire[];
  uptime: number;
  portCheck: PortCheckStatus;
}
