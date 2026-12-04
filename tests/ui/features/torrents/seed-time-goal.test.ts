import { describe, it, expect } from 'vitest';
import { formatSeedTimeGoal, parseSeedTimeGoal, seedTimeGoalInput } from '@ui/features/torrents/seed-time-goal';

describe('formatSeedTimeGoal', () => {
  it('shows the drawn hours rounded to a tenth, or none', () => {
    expect(formatSeedTimeGoal(72)).toBe('72h');
    expect(formatSeedTimeGoal(97.46)).toBe('97.5h');
    expect(formatSeedTimeGoal(null)).toBe('none');
  });
});

describe('seedTimeGoalInput', () => {
  it('starts editing from the current goal, or -1 when there is none', () => {
    expect(seedTimeGoalInput(97.46)).toBe('97.5');
    expect(seedTimeGoalInput(null)).toBe('-1');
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
