import { describe, it, expect } from 'vitest';
import { accrueSeedTime } from '@src/engine/seed-goals.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';

describe('accrueSeedTime', () => {
  it('only counts time for torrents that are announcing as seeders', () => {
    const seeding = makeManagedTorrent('a', { active: true, seeding: true, lastEvent: 'started' });
    const failing = makeManagedTorrent('b', { active: true, seeding: false, lastEvent: 'started' });
    const stopped = makeManagedTorrent('c', { active: true, seeding: true, lastEvent: 'stopped' });
    const queued = makeManagedTorrent('d', { active: false, seeding: true, lastEvent: 'started' });
    seeding.seedState.seedTime = 1000;

    accrueSeedTime([seeding, failing, stopped, queued], 60_000);

    expect(seeding.seedState.seedTime).toBe(61_000);
    expect(failing.seedState.seedTime).toBeUndefined();
    expect(stopped.seedState.seedTime).toBeUndefined();
    expect(queued.seedState.seedTime).toBeUndefined();
  });
});
