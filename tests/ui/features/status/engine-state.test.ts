import { describe, expect, it } from 'vitest';
import { engineState } from '@ui/features/status/engine-state';

describe('engineState', () => {
  it('is idle while the engine is stopped, whatever the torrents report', () => {
    expect(engineState(false, 3, 3)).toBe('idle');
    expect(engineState(undefined, 3, 3)).toBe('idle');
  });

  it('prefers seeding over announcing while running', () => {
    expect(engineState(true, 1, 4)).toBe('seeding');
    expect(engineState(true, 0, 4)).toBe('announcing');
    expect(engineState(true, 0, 0)).toBe('idle');
  });
});
