import { z } from 'zod';

const optionalNonNegative = z.number().refine((v) => v === -1 || v >= 0, { message: 'Must be -1 (off) or >= 0' }).default(-1);

const trackerList = z.array(z.string().trim().toLowerCase().min(1).max(253)).max(500).default([]);

export const configSchema = z.object({
  client: z.string().min(1),
  port: z.number().int().min(1).max(65535).default(49152),
  minUploadRate: z.number().min(0).default(100),
  maxUploadRate: z.number().min(0).default(500),
  simultaneousSeed: z.number().int().min(-1).refine((v) => v !== 0, { message: 'Must be -1 (unlimited) or >= 1' }).default(-1),
  seedRotationInterval: z.number().int().min(1).max(999999).default(15),
  keepTorrentWithZeroLeechers: z.boolean().default(true),
  skipIfNoPeers: z.boolean().default(true),
  minLeechers: z.number().int().min(0).default(1),
  minSeeders: z.number().int().min(0).default(1),
  minRatioTarget: z.number().default(-1),
  maxRatioTarget: z.number().default(-1),
  minSeedTime: optionalNonNegative,
  maxSeedTime: optionalNonNegative,
  deleteCompletedAfterDays: optionalNonNegative,
  privateTrackers: trackerList,
  publicTrackers: trackerList,
  seedPrivateTorrents: z.boolean().default(true),
  seedPublicTorrents: z.boolean().default(false),
  showFileName: z.boolean().default(true),
  theme: z.string().min(1).max(32).regex(/^[a-z0-9-]+$/).default('midnight'),
  colorStyle: z.enum(['auto', 'light', 'dark']).default('auto'),
});

export const stateSchema = z.object({
  torrents: z.record(
    z.string(),
    z.object({
      infoHash: z.string(),
      uploaded: z.number(),
      downloaded: z.number(),
      lastAnnounce: z.number(),
      announceCount: z.number(),
      ratioRoll: z.number().min(0).max(1).optional(),
      ratioTargetOverride: z.number().optional(),
      seedTime: z.number().min(0).optional(),
      goalReachedAt: z.number().optional(),
      seedTimeRoll: z.number().min(0).max(1).optional(),
      seedTimeOverride: z.number().optional(),
      privacyOverride: z.enum(['private', 'public']).optional(),
    })
  ),
  lastSaved: z.number(),
});
