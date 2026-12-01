import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeSocket, fetchMock, jsonResponse, resetStoreEnv, socketModuleMock } from '../helpers';

vi.mock('@ui/services/socket', () => socketModuleMock());

import { useSeedrStore } from '@ui/stores/seedr';

const snapshot = () => [
  { id: 2, type: 'announce:failure', data: { error: 'boom' }, time: 2000 },
  { id: 1, type: 'started', data: {}, time: 1000 },
];

describe('Seedr store event log', () => {
  let socket: FakeSocket;

  beforeEach(() => {
    socket = resetStoreEnv();
  });

  it('replaces the event log from a snapshot so a reconnect does not duplicate history', () => {
    const store = useSeedrStore();

    socket.emitLocal('events:snapshot', snapshot());
    expect(store.events).toHaveLength(2);

    socket.emitLocal('events:snapshot', snapshot());
    expect(store.events.map((e) => e.id)).toEqual([2, 1]);
  });

  it('prepends live event records and keeps the newest first', () => {
    const store = useSeedrStore();

    socket.emitLocal('events:snapshot', [{ id: 1, type: 'started', data: {}, time: 1000 }]);
    socket.emitLocal('event:new', { id: 2, type: 'announce:success', data: { seeders: 3 }, time: 2000 });

    expect(store.events.map((e) => e.id)).toEqual([2, 1]);
  });

  it('caps the event log at the server cap', () => {
    const store = useSeedrStore();

    for (let i = 1; i <= 505; i++) {
      socket.emitLocal('event:new', { id: i, type: 'announce:success', data: { index: i }, time: i });
    }

    expect(store.events).toHaveLength(500);
    expect(store.events[0]?.id).toBe(505);
  });

  it('dismisses an event optimistically and restores it when the server refuses', async () => {
    const store = useSeedrStore();
    socket.emitLocal('events:snapshot', snapshot());

    fetchMock().mockResolvedValueOnce(jsonResponse({}) as any);
    await store.dismissEvent(2);
    expect(fetchMock()).toHaveBeenLastCalledWith('/api/events/2', { method: 'DELETE' });
    expect(store.events.map((e) => e.id)).toEqual([1]);

    socket.emitLocal('events:snapshot', snapshot());
    fetchMock().mockResolvedValueOnce(jsonResponse({}, false, 500) as any);
    await store.dismissEvent(2);
    expect(store.events.map((e) => e.id)).toEqual([2, 1]);
  });

  it('clears all events and restores them when the server refuses', async () => {
    const store = useSeedrStore();
    socket.emitLocal('events:snapshot', snapshot());

    fetchMock().mockRejectedValueOnce(new Error('network down'));
    await store.clearEvents();
    expect(store.events).toHaveLength(2);

    fetchMock().mockResolvedValueOnce(jsonResponse({}) as any);
    await store.clearEvents();
    expect(fetchMock()).toHaveBeenLastCalledWith('/api/events', { method: 'DELETE' });
    expect(store.events).toEqual([]);
  });
});
