import type { IncomingHttpHeaders } from 'node:http';

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

export function isSameOrigin(headers: IncomingHttpHeaders): boolean {
  const origin = firstValue(headers.origin);
  if (!origin) return true;

  const host = originHost(origin);
  if (!host) return false;

  const allowed = [headers.host, firstValue(headers['x-forwarded-host'])];
  return allowed.some((candidate) => candidate !== undefined && candidate.toLowerCase() === host.toLowerCase());
}
