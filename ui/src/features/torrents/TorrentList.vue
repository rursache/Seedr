<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { filterTorrents, groupByPhase, sortTorrents } from './torrent-view';
import { useTorrentSort } from './useTorrentSort';
import { useCollapsedGroups } from './useCollapsedGroups';
import TorrentListHeader from './TorrentListHeader.vue';
import TorrentListEmpty from './TorrentListEmpty.vue';
import PhaseBlock from './PhaseBlock.vue';

const store = useSeedrStore();
const { sortField, sortDir, toggleSort } = useTorrentSort();
const { isCollapsed, toggle } = useCollapsedGroups();

const search = ref('');
const showFileName = computed(() => store.config?.showFileName ?? true);

const visibleTorrents = computed(() =>
  sortTorrents(
    filterTorrents(store.torrents, search.value, store.statusFilter, store.matchesStatus),
    sortField.value,
    sortDir.value
  )
);

const blocks = computed(() => groupByPhase(visibleTorrents.value));
const empty = computed(() => store.torrents.length === 0 || visibleTorrents.value.length === 0);
</script>

<template>
  <div v-if="empty" class="bg-surface-raised rounded-xl border border-line-subtle">
    <TorrentListHeader
      v-model:search="search"
      title="Torrents"
      :total="store.torrents.length"
      :controls="true"
      :sort-field="sortField"
      :sort-dir="sortDir"
      @sort="toggleSort"
    />
    <TorrentListEmpty :search="search" />
  </div>

  <div v-else class="space-y-6">
    <div v-for="(block, bi) in blocks" :key="block.key" class="bg-surface-raised rounded-xl border border-line-subtle">
      <TorrentListHeader
        v-model:search="search"
        :title="block.name"
        :subtitle="block.subtitle"
        :count="block.count"
        :total="store.torrents.length"
        :controls="bi === 0"
        :sort-field="sortField"
        :sort-dir="sortDir"
        @sort="toggleSort"
      />
      <PhaseBlock :block="block" :show-file-name="showFileName" :is-collapsed="isCollapsed" @toggle="toggle" />
    </div>
  </div>
</template>
