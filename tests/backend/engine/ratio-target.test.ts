import { describe, expect, it } from 'vitest';
import { ratioTargetFor } from '@src/engine/ratio-target.js';
import { ratioRangeIssue, withUsableMaxRatio } from '@src/config/ratio-range.js';

const range = (uploadRatioTarget: number, maxRatioTarget: number) => ({ uploadRatioTarget, maxRatioTarget });

describe('ratioTargetFor', () => {
  it('has no target while the min is unlimited or not positive', () => {
    expect(ratioTargetFor(range(-1, -1), { ratioRoll: 0.5 })).toBeNull();
    expect(ratioTargetFor(range(0, -1), { ratioRoll: 0.5 })).toBeNull();
  });

  it('keeps the old fixed target when no max is set', () => {
    expect(ratioTargetFor(range(2, -1), { ratioRoll: 0.9 })).toBe(2);
    expect(ratioTargetFor(range(2, 2), { ratioRoll: 0.9 })).toBe(2);
  });

  it('places each torrent inside the range by its own roll', () => {
    expect(ratioTargetFor(range(1, 3), { ratioRoll: 0 })).toBe(1);
    expect(ratioTargetFor(range(1, 3), { ratioRoll: 0.25 })).toBe(1.5);
    expect(ratioTargetFor(range(1, 3), { ratioRoll: 0.999 })).toBeCloseTo(2.998);
  });

  it('falls back to the min for a torrent without a roll', () => {
    expect(ratioTargetFor(range(1, 3), {})).toBe(1);
  });
});

describe('ratioRangeIssue', () => {
  it('accepts no max, a max equal to the min and a proper range', () => {
    expect(ratioRangeIssue(range(-1, -1))).toBeNull();
    expect(ratioRangeIssue(range(0, -1))).toBeNull();
    expect(ratioRangeIssue(range(2, -1))).toBeNull();
    expect(ratioRangeIssue(range(2, 2))).toBeNull();
    expect(ratioRangeIssue(range(1, 3))).toBeNull();
  });

  it('rejects a max without a min and a max below the min', () => {
    expect(ratioRangeIssue(range(-1, 2))).toMatch(/min ratio target before/);
    expect(ratioRangeIssue(range(3, 2))).toMatch(/lower than the min/);
  });

  it('repairs an unusable max by dropping it and keeping the min', () => {
    expect(withUsableMaxRatio(range(3, 2))).toEqual({ config: range(3, -1), repaired: true });
    expect(withUsableMaxRatio(range(1, 3))).toEqual({ config: range(1, 3), repaired: false });
  });
});
