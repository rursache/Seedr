import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const DATA_DIR = resolve(process.env['DATA_DIR'] || 'data');
export const CLIENTS_DIR = resolve(process.env['CLIENTS_DIR'] || join(DATA_DIR, 'clients'));
export const TORRENTS_DIR = resolve(process.env['TORRENTS_DIR'] || join(DATA_DIR, 'torrents'));
export const CONFIG_PATH = join(DATA_DIR, 'config.json');
export const STATE_PATH = join(DATA_DIR, 'state.json');
export const BUNDLED_CLIENTS_DIR = resolve('clients');

export function ensureDataDirs(): void {
  for (const dir of [DATA_DIR, CLIENTS_DIR, TORRENTS_DIR]) {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }
}
