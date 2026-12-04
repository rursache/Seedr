import { describe, it, expect } from 'vitest';
import { toggleTrackerList, trackerListOf } from '@ui/features/torrents/tracker-lists';

const lists = (privateTrackers: string[], publicTrackers: string[]) => ({ privateTrackers, publicTrackers });

describe('tracker list shortcuts', () => {
  it('adds a host to one list and takes it out of the other', () => {
    const next = toggleTrackerList(lists(['t.example.org', 'a.org'], []), 't.example.org', 'public');
    expect(next).toEqual(lists(['a.org'], ['t.example.org']));
    expect(trackerListOf(next, 't.example.org')).toBe('public');
  });

  it('removes a host when its current list is toggled again', () => {
    const next = toggleTrackerList(lists(['t.example.org'], []), 't.example.org', 'private');
    expect(next).toEqual(lists([], []));
    expect(trackerListOf(next, 't.example.org')).toBeNull();
  });
});
