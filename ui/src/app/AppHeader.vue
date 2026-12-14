<script setup lang="ts">
import TorrentUpload from '@/features/torrents/TorrentUpload.vue';
import ConnectionIndicator from './header/ConnectionIndicator.vue';
import SeedingToggleButton from './header/SeedingToggleButton.vue';
import EventLogButton from './header/EventLogButton.vue';
import SettingsButton from './header/SettingsButton.vue';
import SignOutButton from './header/SignOutButton.vue';

defineEmits<{ openSettings: []; openEventLog: [] }>();
</script>

<template>
  <nav class="bg-surface-raised/80 backdrop-blur-sm border-b border-line-subtle sticky top-0 z-40">
    <div class="max-w-7xl mx-auto px-4">
      <div class="flex items-center justify-between h-14">
        <div class="flex items-center gap-2 md:gap-4">
          <img src="/favicon.svg" alt="Seedr" class="h-6 w-6" />
          <span class="text-lg font-bold text-content tracking-tight">Seedr</span>
          <ConnectionIndicator />
        </div>

        <div class="flex items-center gap-1.5 md:gap-2">
          <SeedingToggleButton />

          <TorrentUpload />

          <div class="w-px h-5 bg-surface-hover/50"></div>

          <EventLogButton @open="$emit('openEventLog')" />

          <SettingsButton @open="$emit('openSettings')" />

          <SignOutButton />
        </div>
      </div>
    </div>
  </nav>
</template>
