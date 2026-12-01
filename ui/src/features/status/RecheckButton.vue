<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';

const store = useSeedrStore();
</script>

<template>
  <button
    @click="store.checkPort()"
    class="text-content-muted hover:text-content-strong transition-colors"
  >
    &#x21bb;
  </button>
</template>
