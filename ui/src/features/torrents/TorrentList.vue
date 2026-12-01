<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { filterTorrents, groupByTracker, sortTorrents } from './torrent-view';
import { useTorrentSort } from './useTorrentSort';
import { useCollapsedGroups } from './useCollapsedGroups';
import TorrentListHeader from './TorrentListHeader.vue';
import TorrentListEmpty from './TorrentListEmpty.vue';
import TorrentGroup from './TorrentGroup.vue';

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

const groups = computed(() => groupByTracker(visibleTorrents.value));
</script>

<template>
  <div class="bg-surface-raised rounded-xl border border-line-subtle">
    <TorrentListHeader
      v-model:search="search"
      :count="store.torrents.length"
      :sort-field="sortField"
      :sort-dir="sortDir"
      @sort="toggleSort"
    />

    <TorrentListEmpty
      v-if="store.torrents.length === 0 || visibleTorrents.length === 0"
      :search="search"
    />

    <div v-else>
      <TorrentGroup
        v-for="(group, gi) in groups"
        :key="group.host"
        :group="group"
        :first="gi === 0"
        :collapsed="isCollapsed(group.host)"
        :show-file-name="showFileName"
        @toggle="toggle(group.host)"
      />
    </div>
  </div>
</template>
