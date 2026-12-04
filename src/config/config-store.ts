import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import type { AppConfig } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { CONFIG_PATH, ensureDataDirs } from './paths.js';
import { configSchema } from './schema.js';
import { migrateLegacyRatioTarget, ratioRangeIssue } from './ratio-range.js';
import { pickDefaultClient, syncBundledClients } from './client-profiles.js';

const logger = createLogger('config');

function defaultConfig(): AppConfig {
  return { ...configSchema.parse({ client: pickDefaultClient() }) };
}

function readRawConfig(): Record<string, unknown> | null {
  try {
    const raw = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));
    return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : null;
  } catch {
    return null;
  }
}

function repairConfig(raw: Record<string, unknown>): { config: AppConfig; repairedFields: string[] } {
  const defaults = defaultConfig();
  const repaired: Record<string, unknown> = {};
  const repairedFields: string[] = [];

  for (const key of Object.keys(configSchema.shape) as (keyof AppConfig)[]) {
    if (key in raw) {
      const fieldResult = configSchema.shape[key].safeParse(raw[key]);
      if (fieldResult.success) {
        repaired[key] = fieldResult.data;
        continue;
      }
    }
    repairedFields.push(key);
    repaired[key] = defaults[key];
  }

  const config = repaired as unknown as AppConfig;
  if (ratioRangeIssue(config)) {
    config.minRatioTarget = defaults.minRatioTarget;
    config.maxRatioTarget = defaults.maxRatioTarget;
    repairedFields.push('minRatioTarget', 'maxRatioTarget');
  }

  return { config, repairedFields };
}

export function loadConfig(): AppConfig {
  ensureDataDirs();
  syncBundledClients();

  if (!existsSync(CONFIG_PATH)) {
    const cfg = defaultConfig();
    saveConfig(cfg);
    logger.info('Created default config.json');
    return cfg;
  }

  const raw = readRawConfig();
  if (!raw) {
    logger.warn('Could not parse config.json, using defaults');
    const cfg = defaultConfig();
    saveConfig(cfg);
    return cfg;
  }

  const migrated = migrateLegacyRatioTarget(raw);
  const strict = configSchema.safeParse(raw);
  if (strict.success && !ratioRangeIssue(strict.data)) {
    if (migrated) saveConfig(strict.data as AppConfig);
    return strict.data as AppConfig;
  }

  const { config, repairedFields } = repairConfig(raw);
  logger.warn({ repairedFields }, 'Config had invalid entries, repaired with defaults');
  saveConfig(config);
  return config;
}

export function validateConfigUpdate(updates: unknown): Partial<AppConfig> {
  const result = configSchema.partial().safeParse(updates);
  if (!result.success) {
    throw new Error(result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', '));
  }

  const provided = (updates ?? {}) as Record<string, unknown>;
  const allowed = new Set(Object.keys(configSchema.shape));
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(result.data)) {
    if (allowed.has(key) && Object.hasOwn(provided, key)) clean[key] = value;
  }
  return clean as Partial<AppConfig>;
}

export function saveConfig(config: AppConfig): void {
  ensureDataDirs();
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}
