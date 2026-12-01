<script setup lang="ts">
import { computed } from 'vue';
import { useSeedrStore, type TorrentStatusFilter } from '@/stores/seedr';
import StatCard from '@/components/ui/StatCard.vue';

const store = useSeedrStore();

type Segment = { count: number; label: string; color: string; status: TorrentStatusFilter };

const segments = computed(() => {
  const list: Segment[] = [];
  if (store.seedingCount > 0) list.push({ count: store.seedingCount, label: 'seeding', color: 'text-primary', status: 'seeding' });
  if (store.errorCount > 0) list.push({ count: store.errorCount, label: 'error', color: 'text-danger', status: 'error' });
  if (store.waitingCount > 0) list.push({ count: store.waitingCount, label: 'waiting', color: 'text-waiting', status: 'waiting' });
  if (store.completedCount > 0) list.push({ count: store.completedCount, label: 'completed', color: 'text-info', status: 'completed' });
  if (list.length === 0) list.push({ count: 0, label: 'seeding', color: 'text-content-faint', status: null });
  return list;
});
</script>

<template>
  <StatCard title="Torrents">
    <div class="mt-1 text-base md:text-lg font-semibold text-content flex items-baseline flex-wrap gap-x-1">
      <template v-for="(seg, i) in segments" :key="seg.label">
        <span v-if="i > 0" class="text-content-ghost">,</span>
        <component
          :is="seg.status ? 'button' : 'span'"
          :class="[
            'inline-flex items-baseline gap-1 rounded transition-colors',
            seg.status ? 'cursor-pointer hover:bg-surface-input/60' : '',
          ]"
          :title="seg.status ? `Show only ${seg.label} torrents` : undefined"
          @click="seg.status && store.toggleStatusFilter(seg.status)"
        >
          <span>{{ seg.count }}</span>
          <span
            class="text-sm"
            :class="[seg.color, store.statusFilter === seg.status ? 'font-semibold' : 'font-normal']"
          >{{ seg.label }}</span>
        </component>
      </template>
      <span class="text-content-ghost">/</span>
      {{ store.torrents.length }}
      <span class="text-content-faint text-sm font-normal">loaded</span>
    </div>
  </StatCard>
</template>
