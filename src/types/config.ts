export type ColorStyle = 'auto' | 'light' | 'dark';

export interface AppConfig {
  client: string;
  port: number;
  minUploadRate: number;
  maxUploadRate: number;
  simultaneousSeed: number;
  seedRotationInterval: number;
  keepTorrentWithZeroLeechers: boolean;
  skipIfNoPeers: boolean;
  minLeechers: number;
  minSeeders: number;
  minRatioTarget: number;
  maxRatioTarget: number;
  minSeedTime: number;
  maxSeedTime: number;
  deleteCompletedAfterDays: number;
  privateTrackers: string[];
  publicTrackers: string[];
  seedPrivateTorrents: boolean;
  seedPublicTorrents: boolean;
  showFileName: boolean;
  theme: string;
  colorStyle: ColorStyle;
}
