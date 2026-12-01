import { describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { useTempConfigEnv } from '@tests/helpers/config-env.js';

const env = useTempConfigEnv('state-store');

const { loadState, saveState } = await import('@src/config/state-store.js');

describe('loadState', () => {
  it('should return empty state when no file exists', () => {
    const state = loadState();
    expect(state.torrents).toEqual({});
    expect(state.lastSaved).toBeGreaterThan(0);
  });

  it('should load valid state file', () => {
    const stateData = {
      torrents: {
        abc123: {
          infoHash: 'abc123',
          uploaded: 50000,
          downloaded: 0,
          lastAnnounce: 1000000,
          announceCount: 5,
        },
      },
      lastSaved: 1000000,
    };

    writeFileSync(join(env.dataDir, 'state.json'), JSON.stringify(stateData));

    const state = loadState();
    expect(state.torrents['abc123']).toBeDefined();
    expect(state.torrents['abc123']!.uploaded).toBe(50000);
    expect(state.torrents['abc123']!.announceCount).toBe(5);
  });

  it('should return fresh state on corrupted file', () => {
    writeFileSync(join(env.dataDir, 'state.json'), 'broken json');

    const state = loadState();
    expect(state.torrents).toEqual({});
  });

  it('should return fresh state on invalid schema', () => {
    writeFileSync(
      join(env.dataDir, 'state.json'),
      JSON.stringify({ torrents: 'not-an-object', lastSaved: 'not-a-number' })
    );

    const state = loadState();
    expect(state.torrents).toEqual({});
  });
});

describe('saveState', () => {
  it('should persist state and update lastSaved', () => {
    const state = { torrents: {}, lastSaved: 0 };
    saveState(state);

    expect(state.lastSaved).toBeGreaterThan(0);
    const raw = JSON.parse(readFileSync(join(env.dataDir, 'state.json'), 'utf-8'));
    expect(raw.lastSaved).toBeGreaterThan(0);
  });
});

