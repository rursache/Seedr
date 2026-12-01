<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';

defineProps<{ search: string }>();

const store = useSeedrStore();
</script>

<template>
  <div v-if="store.torrents.length === 0" class="px-4 py-8 text-center text-content-muted text-sm">
    No torrents loaded. Drop .torrent files anywhere or use Add Torrent.
  </div>

  <div v-else class="px-4 py-8 text-center text-content-muted text-sm">
    <template v-if="search">No torrents matching "{{ search }}"</template>
    <template v-else>No {{ store.statusFilter }} torrents</template>
    <button
      v-if="store.statusFilter"
      @click="store.toggleStatusFilter(store.statusFilter)"
      class="ml-2 text-xs text-info-accent hover:underline"
    >Clear filter</button>
  </div>
</template>
