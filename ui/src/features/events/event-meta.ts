import type { SeedrEvent } from '@/types';

export type Severity = 'error' | 'warn' | 'success' | 'info';

export interface EventMeta {
  label: string;
  severity: Severity;
}

const META: Record<string, EventMeta> = {
  'announce:failure': { label: 'Announce failed', severity: 'error' },
  'announce:success': { label: 'Announced', severity: 'success' },
  'torrent:added': { label: 'Torrent added', severity: 'info' },
  'torrent:removed': { label: 'Torrent removed', severity: 'info' },
  'torrent:completed': { label: 'Ratio target reached', severity: 'success' },
  started: { label: 'Seeding started', severity: 'success' },
  stopped: { label: 'Seeding stopped', severity: 'warn' },
};

export const SEVERITY_STYLE: Record<Severity, { dot: string; text: string }> = {
  error: { dot: 'bg-danger-accent', text: 'text-danger-accent' },
  warn: { dot: 'bg-warning-accent', text: 'text-warning-accent' },
  success: { dot: 'bg-primary-accent', text: 'text-primary-accent' },
  info: { dot: 'bg-info-accent', text: 'text-info-accent' },
};

const PROBLEMS = new Set<Severity>(['error', 'warn']);

export function eventMeta(type: string): EventMeta {
  return META[type] ?? { label: type, severity: 'info' };
}

export function isProblem(type: string): boolean {
  return PROBLEMS.has(eventMeta(type).severity);
}

export function isAlert(type: string): boolean {
  return type.includes('failure') || type === 'stopped';
}

export function hasUnseenAlerts(events: SeedrEvent[], lastSeenId: number): boolean {
  return events.some((e) => e.id > lastSeenId && isAlert(e.type));
}

export function eventSubject(event: SeedrEvent): string {
  const d = event.data;
  if (!d) return '';
  if (typeof d.name === 'string' && d.name) return d.name;
  if (typeof d.infoHash === 'string' && d.infoHash) return d.infoHash.slice(0, 8);
  return '';
}

export function eventDetail(event: SeedrEvent): string {
  const d = event.data;
  if (!d) return '';
  if (typeof d.error === 'string' && d.error) return d.error;
  if (typeof d.reason === 'string' && d.reason) return d.reason;
  if (typeof d.seeders === 'number') return `${d.seeders} seeders, ${d.leechers} leechers`;
  return '';
}

export function eventTracker(event: SeedrEvent): string {
  const d = event.data;
  return typeof d?.tracker === 'string' ? d.tracker : '';
}
