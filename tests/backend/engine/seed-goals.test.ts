import { describe, it, expect } from 'vitest';
import { accrueSeedTime, goalPhase } from '@src/engine/seed-goals.js';
import { makeConfig, makeManagedTorrent } from '@tests/helpers/fixtures.js';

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

describe('goalPhase', () => {
  const HOUR = 60 * 60 * 1000;
  const ratioAndTime = makeConfig({ minRatioTarget: 1, maxRatioTarget: 1, minSeedTime: 10, maxSeedTime: 10 });

  function torrent(overrides: { completed?: boolean; hours?: number; isPrivate?: boolean } = {}) {
    const t = makeManagedTorrent('a', { completed: overrides.completed ?? false });
    t.seedState.seedTime = (overrides.hours ?? 0) * HOUR;
    t.meta.isPrivate = overrides.isPrivate ?? true;
    return t;
  }

  it('names which goals are still pending', () => {
    expect(goalPhase(ratioAndTime, torrent())).toBe('ratioAndSeedTime');
    expect(goalPhase(ratioAndTime, torrent({ hours: 12 }))).toBe('ratio');
    expect(goalPhase(ratioAndTime, torrent({ completed: true, hours: 2 }))).toBe('seedTime');
    expect(goalPhase(ratioAndTime, torrent({ completed: true, hours: 12 }))).toBe('completed');
  });

  it('puts public torrents aside and flags torrents without any goal', () => {
    expect(goalPhase(ratioAndTime, torrent({ isPrivate: false }))).toBe('excluded');
    expect(goalPhase(makeConfig(), torrent())).toBe('noGoal');
  });
});
