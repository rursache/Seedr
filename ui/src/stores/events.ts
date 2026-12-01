import { ref } from 'vue';
import * as api from '@/services/api';
import type { SeedrEvent } from '@/types';

export const MAX_EVENTS = 500;

export function createEventsSlice() {
  const events = ref<SeedrEvent[]>([]);

  function replaceEvents(records: SeedrEvent[]) {
    events.value = records;
  }

  function pushEvent(record: SeedrEvent) {
    events.value.unshift(record);
    if (events.value.length > MAX_EVENTS) events.value.pop();
  }

  async function fetchEvents() {
    try {
      events.value = await api.getEvents();
    } catch (e) {
      console.error('Failed to fetch events:', e);
    }
  }

  async function clearEvents() {
    const previous = events.value;
    events.value = [];
    try {
      await api.deleteEvents();
    } catch {
      events.value = previous;
    }
  }

  async function dismissEvent(id: number) {
    const previous = events.value;
    events.value = events.value.filter((e) => e.id !== id);
    try {
      await api.deleteEvent(id);
    } catch {
      events.value = previous;
    }
  }

  return { events, replaceEvents, pushEvent, fetchEvents, clearEvents, dismissEvent };
}
