import { describe, expect, it } from 'vitest';
import {
  eventDetail,
  eventMeta,
  eventSubject,
  eventTracker,
  hasUnseenAlerts,
  isProblem,
} from '@ui/features/events/event-meta';
import { filterEvents } from '@ui/features/events/event-filter';
import type { SeedrEvent } from '@ui/types';

const event = (id: number, type: string, data?: Record<string, unknown>): SeedrEvent => ({ id, type, data, time: id });

describe('eventMeta', () => {
  it('labels known types and falls back to the raw type as info', () => {
    expect(eventMeta('announce:failure')).toEqual({ label: 'Announce failed', severity: 'error' });
    expect(eventMeta('stopped')).toEqual({ label: 'Seeding stopped', severity: 'warn' });
    expect(eventMeta('something:new')).toEqual({ label: 'something:new', severity: 'info' });
  });

  it('treats errors and warnings as problems', () => {
    expect(isProblem('announce:failure')).toBe(true);
    expect(isProblem('stopped')).toBe(true);
    expect(isProblem('announce:success')).toBe(false);
    expect(isProblem('unknown')).toBe(false);
  });
});

describe('event fields', () => {
  it('names the torrent, falling back to a short hash', () => {
    expect(eventSubject(event(1, 'x', { name: 'Ubuntu', infoHash: 'abcdef123456' }))).toBe('Ubuntu');
    expect(eventSubject(event(1, 'x', { infoHash: 'abcdef123456' }))).toBe('abcdef12');
    expect(eventSubject(event(1, 'x'))).toBe('');
  });

  it('prefers the error as detail, then peer counts', () => {
    expect(eventDetail(event(1, 'x', { error: 'timeout', seeders: 1, leechers: 2 }))).toBe('timeout');
    expect(eventDetail(event(1, 'x', { seeders: 1, leechers: 2 }))).toBe('1 seeders, 2 leechers');
    expect(eventDetail(event(1, 'x', {}))).toBe('');
  });

  it('explains why a torrent was removed automatically', () => {
    expect(eventDetail(event(1, 'torrent:removed', { reason: 'Deleted 2 days after reaching its ratio target' }))).toBe(
      'Deleted 2 days after reaching its ratio target'
    );
  });

  it('reads the tracker only when it is a string', () => {
    expect(eventTracker(event(1, 'x', { tracker: 'http://t/announce' }))).toBe('http://t/announce');
    expect(eventTracker(event(1, 'x', { tracker: 42 }))).toBe('');
  });
});

describe('hasUnseenAlerts', () => {
  const events = [event(3, 'announce:success'), event(2, 'announce:failure'), event(1, 'stopped')];

  it('flags failures and stops newer than the last one seen', () => {
    expect(hasUnseenAlerts(events, 0)).toBe(true);
    expect(hasUnseenAlerts(events, 1)).toBe(true);
    expect(hasUnseenAlerts(events, 2)).toBe(false);
  });
});

describe('filterEvents', () => {
  const events = [event(3, 'announce:success'), event(2, 'announce:failure'), event(1, 'stopped'), event(0, 'torrent:added')];

  it('splits the log into problems and activity', () => {
    expect(filterEvents(events, 'all')).toBe(events);
    expect(filterEvents(events, 'problems').map((e) => e.id)).toEqual([2, 1]);
    expect(filterEvents(events, 'activity').map((e) => e.id)).toEqual([3, 0]);
  });
});
