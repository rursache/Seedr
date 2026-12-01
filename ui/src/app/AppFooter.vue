<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';

const store = useSeedrStore();
</script>

<template>
  <footer v-if="store.versionInfo" class="max-w-7xl mx-auto px-4 pb-4 text-center">
    <span class="text-xs text-content-ghost">{{ store.versionInfo.version }}<template v-if="!store.versionInfo.isTagged"> &middot; {{ store.versionInfo.buildDate }}</template></span>
  </footer>
</template>
