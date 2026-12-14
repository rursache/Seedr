import type { LoginOutcome } from '@/types';

export const LOGIN_MESSAGES: Record<Exclude<LoginOutcome, 'ok'>, string> = {
  invalid: 'Invalid username or password',
  throttled: 'Too many failed attempts, try again in a minute',
};

export const LOGIN_UNREACHABLE = 'Could not reach Seedr';
