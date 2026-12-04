import { describe, it, expect } from 'vitest';
import { resolveSeedTimeTarget } from '@src/engine/seed-time-target.js';

const range = (minSeedTime: number, maxSeedTime: number) => ({ minSeedTime, maxSeedTime });

describe('resolveSeedTimeTarget', () => {
  it('places each torrent inside the range by its own roll', () => {
    expect(resolveSeedTimeTarget(range(72, 168), { seedTimeRoll: 0 })).toBe(72);
    expect(resolveSeedTimeTarget(range(72, 168), { seedTimeRoll: 0.5 })).toBe(120);
    expect(resolveSeedTimeTarget(range(48, 96), { seedTimeRoll: 0.5 })).toBe(72);
  });

  it('uses the one bound that is set and has no goal when both are -1', () => {
    expect(resolveSeedTimeTarget(range(72, -1), { seedTimeRoll: 0.9 })).toBe(72);
    expect(resolveSeedTimeTarget(range(-1, 168), { seedTimeRoll: 0.1 })).toBe(168);
    expect(resolveSeedTimeTarget(range(-1, -1), { seedTimeRoll: 0.5 })).toBeNull();
  });

  it('lets a per torrent override win, with -1 meaning no seed time goal', () => {
    expect(resolveSeedTimeTarget(range(72, 168), { seedTimeRoll: 0.5, seedTimeOverride: 10 })).toBe(10);
    expect(resolveSeedTimeTarget(range(72, 168), { seedTimeRoll: 0.5, seedTimeOverride: -1 })).toBeNull();
  });
});
