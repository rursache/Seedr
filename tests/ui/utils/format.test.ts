import { describe, expect, it } from 'vitest';
import { formatCountdown, formatRatio } from '@ui/utils/format';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatCountdown', () => {
  it('shows days and hours, dropping zero hours', () => {
    expect(formatCountdown(2 * DAY + 5 * HOUR + 10 * MINUTE)).toBe('2d 5h');
    expect(formatCountdown(3 * DAY)).toBe('3d');
  });

  it('shows hours and minutes, then minutes, below a day', () => {
    expect(formatCountdown(4 * HOUR + 30 * MINUTE)).toBe('4h 30m');
    expect(formatCountdown(12 * MINUTE)).toBe('12m');
  });

  it('says soon for the last minute or an overdue deletion', () => {
    expect(formatCountdown(30_000)).toBe('soon');
    expect(formatCountdown(-5 * MINUTE)).toBe('soon');
  });
});

describe('formatRatio', () => {
  it('divides upload by size with two decimals', () => {
    expect(formatRatio(1536, 1024)).toBe('1.50');
  });

  it('guards against an empty torrent', () => {
    expect(formatRatio(100, 0)).toBe('0.00');
  });
});
