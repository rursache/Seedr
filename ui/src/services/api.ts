import { notifySessionExpired } from './session-expiry';
import type { AppConfig, AuthSession, LoginOutcome, SeedrEvent, SeedrState, TorrentInfo, VersionInfo } from '@/types';

async function apiFetch(...args: Parameters<typeof fetch>): Promise<Response> {
  const res = await fetch(...args);
  if (res.status === 401) notifySessionExpired();
  return res;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await apiFetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

async function send(url: string, method: string): Promise<void> {
  const res = await apiFetch(url, { method });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export const getConfig = () => getJson<AppConfig>('/api/config');

export async function putConfig(updates: Partial<AppConfig>): Promise<AppConfig> {
  const res = await apiFetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const getClients = () => getJson<string[]>('/api/config/clients');
export const getStatus = () => getJson<SeedrState>('/api/control/status');
export const getTorrents = () => getJson<TorrentInfo[]>('/api/torrents');
export const getVersion = () => getJson<VersionInfo>('/api/version');

export interface UploadResult {
  success?: boolean;
  error?: string;
}

export async function postTorrent(file: File): Promise<UploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiFetch('/api/torrents', { method: 'POST', body: formData });
  if (!res.ok) throw new Error(await rejectionReason(res));
  return res.json();
}

async function rejectionReason(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as UploadResult;
    if (body.error) return body.error;
  } catch {}
  return `HTTP ${res.status}`;
}

export const postAnnounce = (id: string) => send(`/api/torrents/${id}/announce`, 'POST');
export const deleteTorrent = (id: string) => send(`/api/torrents/${id}`, 'DELETE');
export const getEvents = () => getJson<SeedrEvent[]>('/api/events');
export const deleteEvents = () => send('/api/events', 'DELETE');
export const deleteEvent = (id: number) => send(`/api/events/${id}`, 'DELETE');

export const postStart = () => send('/api/control/start', 'POST');
export const postStop = () => send('/api/control/stop', 'POST');
export const postPortCheck = () => send('/api/control/port-check', 'POST');

export async function getSession(): Promise<AuthSession> {
  const res = await fetch('/api/auth/session');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function postLogin(username: string, password: string): Promise<LoginOutcome> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (res.ok) return 'ok';
  if (res.status === 401) return 'invalid';
  if (res.status === 429) return 'throttled';
  throw new Error(`HTTP ${res.status}`);
}

export async function postLogout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' });
}
