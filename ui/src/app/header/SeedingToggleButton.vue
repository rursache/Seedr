<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';

const store = useSeedrStore();
</script>

<template>
  <button
    v-if="store.isSeeding"
    @click="store.stopSeeding()"
    :disabled="store.actionPending"
    class="px-2 md:px-3 py-1.5 bg-danger-strong/50 hover:bg-danger-strong/70 disabled:opacity-50 text-on-accent rounded-lg text-xs font-medium transition-colors"
  >
    <span class="hidden md:inline">{{ store.actionPending ? 'Stopping...' : 'Stop Seeding' }}</span>
    <span class="md:hidden">{{ store.actionPending ? '...' : 'Stop' }}</span>
  </button>
  <button
    v-else
    @click="store.startSeeding()"
    :disabled="store.actionPending || store.torrents.length === 0"
    class="px-2 md:px-3 py-1.5 bg-primary/90 hover:bg-primary-strong disabled:opacity-50 text-on-accent rounded-lg text-xs font-medium transition-colors"
  >
    <span class="hidden md:inline">{{ store.actionPending ? 'Starting...' : 'Start Seeding' }}</span>
    <span class="md:hidden">{{ store.actionPending ? '...' : 'Start' }}</span>
  </button>
</template>
