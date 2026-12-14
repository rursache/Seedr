export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_WINDOW_MS = 60_000;

interface FailureWindow {
  count: number;
  resetAt: number;
}

export class LoginLimiter {
  private readonly failures = new Map<string, FailureWindow>();

  constructor(
    private readonly maxFailures = MAX_LOGIN_FAILURES,
    private readonly windowMs = LOGIN_WINDOW_MS
  ) {}

  retryAfterMs(key: string, now = Date.now()): number {
    this.prune(now);
    const window = this.failures.get(key);
    if (!window || window.count < this.maxFailures) return 0;
    return window.resetAt - now;
  }

  recordFailure(key: string, now = Date.now()): void {
    this.prune(now);
    const window = this.failures.get(key);
    if (window) {
      window.count += 1;
    } else {
      this.failures.set(key, { count: 1, resetAt: now + this.windowMs });
    }
  }

  reset(key: string): void {
    this.failures.delete(key);
  }

  private prune(now: number): void {
    for (const [key, window] of this.failures) {
      if (window.resetAt <= now) this.failures.delete(key);
    }
  }
}
