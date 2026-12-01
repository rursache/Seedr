<script setup lang="ts">
import { computed } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { NO_VALUE, formatSpeed } from '@/utils/format';
import StatCard from '@/components/ui/StatCard.vue';
import { ENGINE_STATE_VIEW, engineState } from './engine-state';

const store = useSeedrStore();

const view = computed(
  () => ENGINE_STATE_VIEW[engineState(store.status?.running, store.seedingCount, store.activeCount)]
);

const speedDisplay = computed(() => {
  if (!store.isSeeding) return NO_VALUE;
  return formatSpeed(store.status?.actualUploadRate ?? 0);
});
</script>

<template>
  <StatCard title="Status">
    <div class="mt-1 flex items-baseline gap-2">
      <span class="text-base md:text-lg font-semibold" :class="view.class">{{ view.label }}</span>
      <span class="text-content-ghost">&middot;</span>
      <span class="text-base md:text-lg font-semibold text-info-accent">{{ speedDisplay }}</span>
    </div>
  </StatCard>
</template>
