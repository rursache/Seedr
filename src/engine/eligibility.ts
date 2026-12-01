import type { AppConfig, TorrentRuntimeState } from '../types/index.js';

function meetsPeerRequirements(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  if (config.skipIfNoPeers && torrent.seeders + torrent.leechers === 0) return false;
  if (!config.keepTorrentWithZeroLeechers && torrent.leechers === 0) return false;
  if (torrent.leechers < config.minLeechers) return false;
  if (torrent.seeders < config.minSeeders) return false;
  return true;
}

export function checkTorrentEligible(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  if (torrent.completed) return false;
  return meetsPeerRequirements(config, torrent);
}

export function checkRatioTarget(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  if (config.uploadRatioTarget <= 0) return false;
  if (torrent.meta.totalSize === 0) return false;
  return torrent.seedState.uploaded / torrent.meta.totalSize >= config.uploadRatioTarget;
}

export function isRotationEligible(config: AppConfig, torrent: TorrentRuntimeState): boolean {
  if (torrent.completed) return false;
  if (torrent.seeders === 0 && torrent.leechers === 0) return true;
  return meetsPeerRequirements(config, torrent);
}
