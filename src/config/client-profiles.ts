import { readFileSync, existsSync, readdirSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createLogger } from '../shared/logger.js';
import { BUNDLED_CLIENTS_DIR, CLIENTS_DIR } from './paths.js';

const logger = createLogger('config');

const FALLBACK_CLIENT = 'qbittorrent-5.1.4.client';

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

export function pickDefaultClient(): string {
  const clients = listClientFiles();
  const qb = clients.find((c) => c.startsWith('qbittorrent'));
  return qb || clients[0] || FALLBACK_CLIENT;
}
