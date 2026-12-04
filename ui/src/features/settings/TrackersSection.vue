<script setup lang="ts">
import type { AppConfig } from '@/types';
import TrackerListField from './TrackerListField.vue';

defineProps<{ form: AppConfig }>();
</script>

<template>
  <div class="space-y-3">
    <h3 class="text-xs font-semibold text-content-muted uppercase tracking-wider">Private Trackers</h3>
    <p class="text-xs text-content-muted">
      Only private torrents are seeded. A torrent is private when its file says so or one of its trackers is in the
      first list; the second list wins over both. Other torrents are marked done on add and deleted after the delay
      above unless you click Seed anyway. One host per line, subdomains included.
    </p>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
      <TrackerListField v-model="form.privateTrackers" label="Always private" hint="(whitelist)" />
      <TrackerListField v-model="form.publicTrackers" label="Always public" hint="(blacklist)" />
    </div>
  </div>
</template>
