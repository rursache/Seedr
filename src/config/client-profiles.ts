import { readFileSync, existsSync, readdirSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createLogger } from '../shared/logger.js';
import { BUNDLED_CLIENTS_DIR, CLIENTS_DIR } from './paths.js';

const logger = createLogger('config');

const QBITTORRENT_FILE = /^qbittorrent-(\d+(?:\.\d+)*)\.client$/i;

export function syncBundledClients(): void {
  if (!existsSync(BUNDLED_CLIENTS_DIR)) return;

  const bundled = readdirSync(BUNDLED_CLIENTS_DIR).filter((f) => f.endsWith('.client'));
  const added: string[] = [];
  const replaced: string[] = [];

  for (const file of bundled) {
    const target = join(CLIENTS_DIR, file);
    try {
      const contents = readFileSync(join(BUNDLED_CLIENTS_DIR, file));
      const existed = existsSync(target);
      if (existed && contents.equals(readFileSync(target))) continue;

      replaceFileContents(target, contents);
      (existed ? replaced : added).push(file);
    } catch (error) {
      logger.warn({ file, error }, 'Could not sync bundled client profile');
    }
  }

  if (added.length > 0 || replaced.length > 0) {
    logger.info({ added, replaced }, 'Synced bundled client profiles');
  }
}

function replaceFileContents(target: string, contents: Buffer): void {
  const temp = `${target}.${process.pid}.tmp`;
  try {
    writeFileSync(temp, contents);
    renameSync(temp, target);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

export function listClientFiles(): string[] {
  if (!existsSync(CLIENTS_DIR)) return [];
  return readdirSync(CLIENTS_DIR)
    .filter((f) => f.endsWith('.client'))
    .sort();
}

export class NoClientProfilesError extends Error {
  constructor() {
    super(
      `No client profiles found in ${CLIENTS_DIR}. Seedr copies its bundled profiles from ${BUNDLED_CLIENTS_DIR} on start, so make sure it runs from its install folder or add a .client file`
    );
    this.name = 'NoClientProfilesError';
  }
}

export function pickDefaultClient(clients: string[] = listClientFiles()): string {
  const chosen = latestQbittorrent(clients) ?? clients[0];
  if (!chosen) throw new NoClientProfilesError();
  return chosen;
}

export function resolveConfiguredClient(configured: string): string {
  if (existsSync(join(CLIENTS_DIR, configured))) return configured;
  const replacement = pickDefaultClient();
  logger.warn({ missing: configured, using: replacement }, 'Configured client profile not found, using another one');
  return replacement;
}

export function latestQbittorrent(clients: string[]): string | null {
  let best: { file: string; version: number[] } | null = null;
  for (const file of clients) {
    const match = QBITTORRENT_FILE.exec(file);
    if (!match) continue;
    const version = match[1]!.split('.').map(Number);
    if (!best || compareVersions(version, best.version) > 0) best = { file, version };
  }
  return best?.file ?? null;
}

function compareVersions(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
