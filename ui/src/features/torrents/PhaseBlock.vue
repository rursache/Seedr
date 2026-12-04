<script setup lang="ts">
import type { PhaseBlockView } from './torrent-view';
import TrackerGroup from './TrackerGroup.vue';

const props = defineProps<{ block: PhaseBlockView; showFileName: boolean; isCollapsed: (key: string) => boolean }>();
const emit = defineEmits<{ toggle: [key: string] }>();

const groupKey = (host: string) => `${props.block.key}:${host}`;
</script>

<template>
  <div v-if="block.count === 0" class="px-4 py-3 text-xs text-content-faint">None</div>
  <div v-else>
    <TrackerGroup
      v-for="(group, gi) in block.trackers"
      :key="group.host"
      :group="group"
      :first="gi === 0"
      :collapsed="isCollapsed(groupKey(group.host))"
      :show-file-name="showFileName"
      @toggle="emit('toggle', groupKey(group.host))"
    />
  </div>
</template>
