import { describe, it, expect } from 'vitest';
import { formatTrackerList, parseTrackerList } from '@ui/features/settings/tracker-list';

describe('parseTrackerList', () => {
  it('takes hosts or full announce URLs, one per line or comma separated, without duplicates', () => {
    expect(parseTrackerList('Tracker.Example.org\nhttps://t.private.io:443/announce?passkey=abc, other.net\n\n other.net')).toEqual([
      'tracker.example.org',
      't.private.io',
      'other.net',
    ]);
  });

  it('round trips through the textarea format', () => {
    expect(parseTrackerList(formatTrackerList(['a.org', 'b.net']))).toEqual(['a.org', 'b.net']);
    expect(parseTrackerList('   ')).toEqual([]);
  });
});
