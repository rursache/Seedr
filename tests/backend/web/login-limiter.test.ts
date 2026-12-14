import { describe, expect, it } from 'vitest';
import { LoginLimiter } from '@src/web/login-limiter.js';

describe('LoginLimiter', () => {
  it('blocks a client after too many failures until the window ends', () => {
    const limiter = new LoginLimiter(3, 60_000);

    for (let i = 0; i < 3; i++) {
      expect(limiter.retryAfterMs('10.0.0.1', 0)).toBe(0);
      limiter.recordFailure('10.0.0.1', 0);
    }

    expect(limiter.retryAfterMs('10.0.0.1', 10_000)).toBe(50_000);
    expect(limiter.retryAfterMs('10.0.0.2', 10_000)).toBe(0);
    expect(limiter.retryAfterMs('10.0.0.1', 60_000)).toBe(0);
  });

  it('forgets failures after a successful login', () => {
    const limiter = new LoginLimiter(2, 60_000);
    limiter.recordFailure('10.0.0.1', 0);
    limiter.reset('10.0.0.1');
    limiter.recordFailure('10.0.0.1', 0);

    expect(limiter.retryAfterMs('10.0.0.1', 0)).toBe(0);
  });
});
