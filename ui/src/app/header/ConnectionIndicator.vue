<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';

const store = useSeedrStore();
</script>

<template>
  <span
    class="flex items-center gap-1.5 text-xs"
    :class="store.connected ? 'text-primary-accent/70' : 'text-danger-accent/70'"
  >
    <span class="w-1.5 h-1.5 rounded-full" :class="store.connected ? 'bg-primary-accent' : 'bg-danger-accent'"></span>
    <span class="hidden sm:inline">{{ store.connected ? 'Connected' : 'Disconnected' }}</span>
  </span>
</template>
