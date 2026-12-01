<script setup lang="ts">
import { ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { EVENT_FILTER_OPTIONS, type EventFilterMode } from './event-filter';

defineProps<{ shown: number }>();
const filter = defineModel<EventFilterMode>('filter', { required: true });

const store = useSeedrStore();
const clearing = ref(false);

async function clearAll() {
  clearing.value = true;
  try {
    await store.clearEvents();
  } finally {
    clearing.value = false;
  }
}
</script>

<template>
  <div class="px-4 py-3 flex items-center justify-between gap-3 border-b border-line-subtle">
    <div class="flex items-center gap-2 min-w-0">
      <div class="relative shrink-0">
        <select
          v-model="filter"
          class="appearance-none bg-surface-input border border-line rounded-lg pl-3 pr-8 py-1.5 text-xs text-content-strong focus:outline-none focus:border-line-strong"
        >
          <option v-for="o in EVENT_FILTER_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <svg
          class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-content-secondary"
          viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      <span class="text-xs text-content-faint shrink-0">
        {{ shown }}{{ filter === 'all' ? '' : ` of ${store.events.length}` }}
      </span>
    </div>

    <button
      :disabled="store.events.length === 0 || clearing"
      @click="clearAll"
      class="shrink-0 text-xs px-2.5 py-1.5 rounded-lg transition-colors text-content-secondary hover:text-danger-accent bg-danger-strong/5 hover:bg-danger-strong/10 border border-danger-strong/10 hover:border-danger-strong/20 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-content-secondary"
    >
      Clear all
    </button>
  </div>
</template>
