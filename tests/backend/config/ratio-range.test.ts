import { describe, it, expect } from 'vitest';
import { migrateLegacyRatioTarget, ratioRangeIssue } from '@src/config/ratio-range.js';

describe('ratioRangeIssue', () => {
  it('accepts an unlimited goal, a fixed goal and a range', () => {
    expect(ratioRangeIssue({ minRatioTarget: -1, maxRatioTarget: -1 })).toBeNull();
    expect(ratioRangeIssue({ minRatioTarget: 2, maxRatioTarget: 2 })).toBeNull();
    expect(ratioRangeIssue({ minRatioTarget: 1.2, maxRatioTarget: 3 })).toBeNull();
  });

  it('rejects a min above the max', () => {
    expect(ratioRangeIssue({ minRatioTarget: 3, maxRatioTarget: 1 })).not.toBeNull();
  });

  it('rejects a range with only one bound set', () => {
    expect(ratioRangeIssue({ minRatioTarget: -1, maxRatioTarget: 2 })).not.toBeNull();
    expect(ratioRangeIssue({ minRatioTarget: 2, maxRatioTarget: -1 })).not.toBeNull();
    expect(ratioRangeIssue({ minRatioTarget: 0, maxRatioTarget: 0 })).not.toBeNull();
  });
});

describe('migrateLegacyRatioTarget', () => {
  it('turns the old single target into a fixed range', () => {
    const raw: Record<string, unknown> = { uploadRatioTarget: 2 };
    expect(migrateLegacyRatioTarget(raw)).toBe(true);
    expect(raw).toEqual({ minRatioTarget: 2, maxRatioTarget: 2 });
  });

  it('drops the old key without overriding a range that is already set', () => {
    const raw: Record<string, unknown> = { uploadRatioTarget: 2, minRatioTarget: 1, maxRatioTarget: 4 };
    expect(migrateLegacyRatioTarget(raw)).toBe(true);
    expect(raw).toEqual({ minRatioTarget: 1, maxRatioTarget: 4 });
  });

  it('leaves a current config untouched', () => {
    const raw: Record<string, unknown> = { minRatioTarget: 1, maxRatioTarget: 4 };
    expect(migrateLegacyRatioTarget(raw)).toBe(false);
    expect(raw).toEqual({ minRatioTarget: 1, maxRatioTarget: 4 });
  });
});
