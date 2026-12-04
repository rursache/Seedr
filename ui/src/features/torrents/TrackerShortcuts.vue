<script setup lang="ts">
import { computed } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { toggleTrackerList, trackerListOf, type TrackerListKind } from './tracker-lists';

const props = defineProps<{ host: string }>();
const store = useSeedrStore();

const listed = computed(() => (store.config ? trackerListOf(store.config, props.host) : null));

async function toggle(kind: TrackerListKind) {
  if (!store.config) return;
  try {
    await store.updateConfig(toggleTrackerList(store.config, props.host, kind));
  } catch {}
}
</script>

<template>
  <span class="inline-flex items-center gap-1" @click.stop>
    <button
      @click="toggle('private')"
      class="text-[0.7rem] px-1.5 rounded border transition-colors"
      :class="listed === 'private' ? 'text-primary-accent border-primary-strong/40 bg-primary-strong/10' : 'text-content-faint border-line/50 hover:text-primary-accent'"
      :title="listed === 'private' ? `Remove ${host} from the private whitelist` : `Always treat every torrent of ${host} as private (whitelist)`"
    >whitelist</button>
    <button
      @click="toggle('public')"
      class="text-[0.7rem] px-1.5 rounded border transition-colors"
      :class="listed === 'public' ? 'text-danger-accent border-danger-strong/40 bg-danger-strong/10' : 'text-content-faint border-line/50 hover:text-danger-accent'"
      :title="listed === 'public' ? `Remove ${host} from the public blacklist` : `Always treat every torrent of ${host} as public (blacklist)`"
    >blacklist</button>
  </span>
</template>
