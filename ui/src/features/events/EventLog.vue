<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';
import { useEventFilter } from './useEventFilter';
import EventLogToolbar from './EventLogToolbar.vue';
import EventLogRow from './EventLogRow.vue';

const store = useSeedrStore();
const { filter, filteredEvents } = useEventFilter();
</script>

<template>
  <div class="flex flex-col">
    <EventLogToolbar v-model:filter="filter" :shown="filteredEvents.length" />

    <div class="max-h-[60vh] overflow-y-auto">
      <div
        v-if="filteredEvents.length === 0"
        class="px-4 py-12 text-center text-sm text-content-faint"
      >
        <template v-if="store.events.length === 0">Nothing has happened yet</template>
        <template v-else>No {{ filter === 'problems' ? 'problems' : 'activity' }} to show</template>
      </div>

      <EventLogRow v-for="event in filteredEvents" :key="event.id" :event="event" />
    </div>
  </div>
</template>
