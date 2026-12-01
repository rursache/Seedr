export type EngineState = 'idle' | 'seeding' | 'announcing';

export function engineState(running: boolean | undefined, seedingCount: number, activeCount: number): EngineState {
  if (!running) return 'idle';
  if (seedingCount > 0) return 'seeding';
  if (activeCount > 0) return 'announcing';
  return 'idle';
}

export const ENGINE_STATE_VIEW: Record<EngineState, { label: string; class: string }> = {
  seeding: { label: 'Seeding', class: 'text-primary-accent' },
  announcing: { label: 'Announcing', class: 'text-warning-accent' },
  idle: { label: 'Idle', class: 'text-content-muted' },
};
