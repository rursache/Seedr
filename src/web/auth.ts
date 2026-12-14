import { timingSafeEqual } from 'node:crypto';

export interface AuthConfig {
  enabled: boolean;
  username: string;
  password: string;
}

export function getAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const username = env['USERNAME'] || '';
  const password = env['PASSWORD'] || '';
  return { enabled: username.length > 0 && password.length > 0, username, password };
}

export function safeEqual(actual: string, expected: string): boolean {
  const actualBuf = Buffer.from(actual);
  const expectedBuf = Buffer.from(expected);
  return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
}

export function verifyBasicAuth(authHeader: string | undefined, config: AuthConfig): boolean {
  if (!config.enabled) return true;
  if (!authHeader || !authHeader.startsWith('Basic ')) return false;

  try {
    const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf-8');
    const colonIdx = decoded.indexOf(':');
    if (colonIdx === -1) return false;

    const userMatch = safeEqual(decoded.slice(0, colonIdx), config.username);
    const passMatch = safeEqual(decoded.slice(colonIdx + 1), config.password);
    return userMatch && passMatch;
  } catch {
    return false;
  }
}

export function tokenToBasicAuth(token: string): string {
  return `Basic ${Buffer.from(token).toString('base64')}`;
}
