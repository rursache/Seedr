import { computed, ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { filterEvents, type EventFilterMode } from './event-filter';

export function useEventFilter() {
  const store = useSeedrStore();
  const filter = ref<EventFilterMode>('all');
  const filteredEvents = computed(() => filterEvents(store.events, filter.value));
  return { filter, filteredEvents };
}
