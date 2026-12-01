export interface TorrentBandwidthInfo {
  infoHash: string;
  seeders: number;
  leechers: number;
  active: boolean;
  eligible: boolean;
}

export interface BandwidthAllocation {
  infoHash: string;
  bytesPerSecond: number;
}

const FLOOR_SHARE = 0.1;

export function isReceivingBandwidth(info: TorrentBandwidthInfo): boolean {
  return info.eligible && info.active;
}

export function computeWeight(info: TorrentBandwidthInfo): number {
  if (!isReceivingBandwidth(info)) return 0;
  const total = info.seeders + info.leechers;
  if (total === 0 || info.leechers === 0) return 0;

  return Math.log(1 + info.leechers) * Math.sqrt(info.leechers / total);
}

export function computeAllocations(
  torrents: Iterable<TorrentBandwidthInfo>,
  rateKBs: number
): BandwidthAllocation[] {
  const eligible = [...torrents].filter(isReceivingBandwidth);
  if (eligible.length === 0) return [];

  const totalBytes = rateKBs * 1024;
  const equalShare = totalBytes / eligible.length;
  const floorBytes = equalShare * FLOOR_SHARE;
  const weightedPool = totalBytes - floorBytes * eligible.length;

  const weights = eligible.map((t) => ({ infoHash: t.infoHash, weight: computeWeight(t) }));
  const totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);

  if (totalWeight === 0) {
    return eligible.map((t) => ({ infoHash: t.infoHash, bytesPerSecond: equalShare }));
  }

  return weights.map((w) => ({
    infoHash: w.infoHash,
    bytesPerSecond: floorBytes + (w.weight / totalWeight) * weightedPool,
  }));
}

export function applyJitter(bytesPerSecond: number, random = Math.random): number {
  return Math.floor(bytesPerSecond * (0.9 + random() * 0.2));
}
