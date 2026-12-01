<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { hasUnseenAlerts } from '@/features/events/event-meta';

const emit = defineEmits<{ open: [] }>();

const store = useSeedrStore();
const lastSeenEventId = ref(0);

const hasErrors = computed(() => hasUnseenAlerts(store.events, lastSeenEventId.value));

function open() {
  emit('open');
  if (store.events.length > 0) lastSeenEventId.value = store.events[0]!.id;
}
</script>

<template>
  <button
    @click="open()"
    class="relative w-[30px] h-[30px] flex items-center justify-center bg-surface-input hover:bg-surface-hover border border-line text-content-secondary hover:text-content rounded-lg transition-colors"
    title="Event Log"
  >
    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.5" y="4" width="19" height="16" rx="2" />
      <path d="m6.5 9 2.5 2.5L6.5 14" />
      <path d="M12 14.5h5.5" />
    </svg>
    <span
      v-if="hasErrors"
      class="absolute -top-0.5 -right-0.5 w-2 h-2 bg-danger-strong rounded-full"
    ></span>
  </button>
</template>
