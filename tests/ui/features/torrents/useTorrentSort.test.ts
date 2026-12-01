import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTorrentSort } from '@ui/features/torrents/useTorrentSort';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, String(value)),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
    data,
  };
}

describe('useTorrentSort', () => {
  let storage: ReturnType<typeof memoryStorage>;

  beforeEach(() => {
    storage = memoryStorage();
    vi.stubGlobal('localStorage', storage);
  });

  it('defaults to name ascending and persists the defaults', () => {
    const { sortField, sortDir } = useTorrentSort();

    expect([sortField.value, sortDir.value]).toEqual(['name', 'asc']);
    expect(Object.fromEntries(storage.data)).toEqual({ sortField: 'name', sortDir: 'asc' });
  });

  it('restores a saved choice', () => {
    storage = memoryStorage({ sortField: 'added', sortDir: 'desc' });
    vi.stubGlobal('localStorage', storage);

    const { sortField, sortDir } = useTorrentSort();

    expect([sortField.value, sortDir.value]).toEqual(['added', 'desc']);
  });

  it('ignores corrupt saved values without overwriting them', () => {
    storage = memoryStorage({ sortField: 'size', sortDir: 'sideways' });
    vi.stubGlobal('localStorage', storage);

    const { sortField, sortDir } = useTorrentSort();

    expect([sortField.value, sortDir.value]).toEqual(['name', 'asc']);
    expect(storage.data.get('sortField')).toBe('size');
  });

  it('flips direction on the active field, resets to ascending on a new one, and saves both', () => {
    const { sortField, sortDir, toggleSort } = useTorrentSort();

    toggleSort('name');
    expect([sortField.value, sortDir.value]).toEqual(['name', 'desc']);
    expect(storage.data.get('sortDir')).toBe('desc');

    toggleSort('added');
    expect([sortField.value, sortDir.value]).toEqual(['added', 'asc']);
    expect(Object.fromEntries(storage.data)).toEqual({ sortField: 'added', sortDir: 'asc' });
  });
});
