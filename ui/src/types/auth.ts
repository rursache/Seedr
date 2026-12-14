export interface AuthSession {
  enabled: boolean;
  authenticated: boolean;
}

export type LoginOutcome = 'ok' | 'invalid' | 'throttled';
