<script setup lang="ts">
import { computed } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { NO_VALUE } from '@/utils/format';
import StatCard from '@/components/ui/StatCard.vue';
import PortCheckIndicator from './PortCheckIndicator.vue';

const store = useSeedrStore();

const ipDisplay = computed(() => {
  if (!store.status?.running) return NO_VALUE;
  return store.status.externalIp || 'Resolving...';
});
</script>

<template>
  <StatCard title="External IP">
    <template #aside>
      <PortCheckIndicator />
    </template>
    <div class="mt-1 flex items-baseline justify-between">
      <div class="text-base md:text-lg font-semibold text-content-strong truncate">{{ ipDisplay }}</div>
      <div v-if="store.status?.running" class="text-base md:text-lg font-semibold text-content-strong shrink-0">{{ store.status.port }}</div>
      <div v-else class="text-base md:text-lg font-semibold text-content-muted shrink-0">&mdash;</div>
    </div>
  </StatCard>
</template>
