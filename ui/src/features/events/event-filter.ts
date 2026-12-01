import type { SeedrEvent } from '@/types';
import { isProblem } from './event-meta';

export type EventFilterMode = 'all' | 'problems' | 'activity';

export const EVENT_FILTER_OPTIONS: { value: EventFilterMode; label: string }[] = [
  { value: 'all', label: 'All events' },
  { value: 'problems', label: 'Problems' },
  { value: 'activity', label: 'Activity' },
];

export function filterEvents(events: SeedrEvent[], mode: EventFilterMode): SeedrEvent[] {
  if (mode === 'all') return events;
  const wantProblem = mode === 'problems';
  return events.filter((e) => isProblem(e.type) === wantProblem);
}
