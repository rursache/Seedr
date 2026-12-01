import { readFileSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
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
    const source = join(BUNDLED_CLIENTS_DIR, file);
    const target = join(CLIENTS_DIR, file);

    if (!existsSync(target)) {
      added.push(file);
    } else if (readFileSync(source).equals(readFileSync(target))) {
      continue;
    } else {
      replaced.push(file);
    }

    copyFileSync(source, target);
  }

  if (added.length > 0 || replaced.length > 0) {
    logger.info({ added, replaced }, 'Synced bundled client profiles');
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
