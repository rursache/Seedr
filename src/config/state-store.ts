import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import type { SeedState } from '../types/index.js';
import { createLogger } from '../shared/logger.js';
import { STATE_PATH, ensureDataDirs } from './paths.js';
import { stateSchema } from './schema.js';

const logger = createLogger('config');

function emptyState(): SeedState {
  return { torrents: {}, lastSaved: Date.now() };
}

export function loadState(): SeedState {
  if (!existsSync(STATE_PATH)) {
    return emptyState();
  }

  try {
    const result = stateSchema.safeParse(JSON.parse(readFileSync(STATE_PATH, 'utf-8')));
    if (result.success) {
      return result.data as SeedState;
    }
    logger.warn('Invalid state.json, starting fresh');
  } catch {
    logger.warn('Could not parse state.json, starting fresh');
  }

  return emptyState();
}

export function saveState(state: SeedState): void {
  ensureDataDirs();
  state.lastSaved = Date.now();
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), 'utf-8');
}
