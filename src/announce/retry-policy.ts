export const ANNOUNCE_INTERVAL_MIN = 60;
export const ANNOUNCE_INTERVAL_MAX = 86_400;

const RETRY_BASE_DELAY = 30_000;
const RETRY_MAX_DELAY = 480_000;
const TRANSIENT_RETRY_BASE_DELAY = 3_000;
const TRANSIENT_RETRY_MAX_DELAY = 48_000;

export function isTransientAnnounceError(error?: string): boolean {
  if (!error) return false;

  return /HTTP tracker returned status 5\d\d\b/i.test(error) ||
    /(?:timed out|timeout|ECONNRESET|EAI_AGAIN|ENOTFOUND|ECONNREFUSED|socket hang up)/i.test(error);
}

export function getAnnounceRetryDelay(consecutiveFailures: number, error?: string): number {
  const exponent = Math.max(1, consecutiveFailures) - 1;

  if (isTransientAnnounceError(error)) {
    return Math.min(TRANSIENT_RETRY_BASE_DELAY * Math.pow(2, exponent), TRANSIENT_RETRY_MAX_DELAY);
  }

  return Math.min(RETRY_BASE_DELAY * Math.pow(2, exponent), RETRY_MAX_DELAY);
}

export function clampAnnounceIntervalMs(intervalSeconds: number): number {
  return Math.max(ANNOUNCE_INTERVAL_MIN, Math.min(intervalSeconds, ANNOUNCE_INTERVAL_MAX)) * 1000;
}
