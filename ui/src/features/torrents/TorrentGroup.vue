<script setup lang="ts">
import type { TorrentGroupView } from './torrent-view';
import TorrentRow from './TorrentRow.vue';

defineProps<{ group: TorrentGroupView; first: boolean; collapsed: boolean; showFileName: boolean }>();
defineEmits<{ toggle: [] }>();
</script>

<template>
  <div>
    <div
      class="px-4 py-2 bg-surface-input/40 flex items-center justify-between cursor-pointer select-none hover:bg-surface-input/60 transition-colors"
      :class="first ? '' : 'border-t border-line-subtle'"
      @click="$emit('toggle')"
    >
      <div class="flex items-center gap-2 text-xs text-content-secondary">
        <span class="text-content-faint text-xs transition-transform duration-200" :class="collapsed ? '' : 'rotate-90'">&#9654;</span>
        <span class="font-medium text-content-strong">{{ group.name }}</span>
        <span class="text-content-faint">{{ group.subtitle }}</span>
      </div>
      <span class="text-xs text-content-faint">{{ group.torrents.length }}</span>
    </div>

    <div
      class="grid transition-[grid-template-rows] duration-200 ease-out"
      :class="collapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'"
    >
      <div class="overflow-hidden min-h-0">
        <TorrentRow
          v-for="torrent in group.torrents"
          :key="torrent.infoHash"
          :torrent="torrent"
          :show-file-name="showFileName"
        />
      </div>
    </div>
  </div>
</template>
