<script setup lang="ts">
import { computed } from 'vue';
import { useSeedrStore, type TorrentInfo } from '@/stores/seedr';
import { trackerHost, trackerName } from './tracker';
import { toggleTrackerList, trackerListOf, type TrackerListKind } from './tracker-lists';

const props = defineProps<{ torrent: TorrentInfo }>();
const store = useSeedrStore();

const host = computed(() => trackerHost(props.torrent.tracker).toLowerCase());
const listed = computed(() => (store.config ? trackerListOf(store.config, host.value) : null));

async function toggle(kind: TrackerListKind) {
  if (!store.config) return;
  try {
    await store.updateConfig(toggleTrackerList(store.config, host.value, kind));
  } catch {}
}
</script>

<template>
  <span class="inline-flex items-center gap-1" :title="host">
    <span>{{ trackerName(host) }}</span>
    <button
      @click="toggle('private')"
      class="text-[0.7rem] px-1.5 rounded border transition-colors"
      :class="listed === 'private' ? 'text-primary-accent border-primary-strong/40 bg-primary-strong/10' : 'text-content-faint border-line/50 hover:text-primary-accent'"
      :title="listed === 'private' ? `Remove ${host} from the private whitelist` : `Always treat ${host} as private (whitelist)`"
    >whitelist</button>
    <button
      @click="toggle('public')"
      class="text-[0.7rem] px-1.5 rounded border transition-colors"
      :class="listed === 'public' ? 'text-danger-accent border-danger-strong/40 bg-danger-strong/10' : 'text-content-faint border-line/50 hover:text-danger-accent'"
      :title="listed === 'public' ? `Remove ${host} from the public blacklist` : `Always treat ${host} as public (blacklist)`"
    >blacklist</button>
  </span>
</template>
