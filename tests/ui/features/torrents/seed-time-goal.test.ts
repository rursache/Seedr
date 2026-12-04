import { describe, it, expect } from 'vitest';
import { formatSeedTimeGoal, parseSeedTimeGoal, seedTimeGoalInput } from '@ui/features/torrents/seed-time-goal';

describe('formatSeedTimeGoal', () => {
  it('describes every combination of min and max', () => {
    expect(formatSeedTimeGoal(72, 72)).toBe('72h');
    expect(formatSeedTimeGoal(72, 168)).toBe('72h to 168h');
    expect(formatSeedTimeGoal(72, -1)).toBe('at least 72h');
    expect(formatSeedTimeGoal(-1, 168)).toBe('at most 168h');
    expect(formatSeedTimeGoal(-1, -1)).toBe('no limit');
    expect(formatSeedTimeGoal(1.25, 1.25)).toBe('1.3h');
  });
});

describe('seedTimeGoalInput', () => {
  it('starts editing from the minimum, then the maximum, then -1', () => {
    expect(seedTimeGoalInput(72, 168)).toBe('72');
    expect(seedTimeGoalInput(-1, 168)).toBe('168');
    expect(seedTimeGoalInput(-1, -1)).toBe('-1');
  });
});

describe('parseSeedTimeGoal', () => {
  it('accepts positive hours and -1, rejects the rest', () => {
    expect(parseSeedTimeGoal('48')).toBe(48);
    expect(parseSeedTimeGoal(' -1 ')).toBe(-1);
    expect(parseSeedTimeGoal('0')).toBeUndefined();
    expect(parseSeedTimeGoal('-5')).toBeUndefined();
    expect(parseSeedTimeGoal('')).toBeUndefined();
    expect(parseSeedTimeGoal('abc')).toBeUndefined();
  });
});
