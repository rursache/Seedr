import { describe, it, expect } from 'vitest';
import { formatRatio, formatRatioGoal, parseRatioGoal, ratioGoalInput } from '@ui/features/torrents/ratio-goal';

describe('ratio goal helpers', () => {
  it('formats the current ratio and the goal', () => {
    expect(formatRatio(1500, 1000)).toBe('1.50');
    expect(formatRatio(1500, 0)).toBe('--');
    expect(formatRatioGoal(1.8456)).toBe('1.85');
    expect(formatRatioGoal(null)).toBe('unlimited');
  });

  it('prefills the editor with the rounded goal, or -1 when unlimited', () => {
    expect(ratioGoalInput(1.8456)).toBe('1.85');
    expect(ratioGoalInput(null)).toBe('-1');
  });

  it('accepts -1 and positive goals and rejects anything else', () => {
    expect(parseRatioGoal('2.5')).toBe(2.5);
    expect(parseRatioGoal(' -1 ')).toBe(-1);
    expect(parseRatioGoal('0')).toBeUndefined();
    expect(parseRatioGoal('-3')).toBeUndefined();
    expect(parseRatioGoal('')).toBeUndefined();
    expect(parseRatioGoal('abc')).toBeUndefined();
  });
});
