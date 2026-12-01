<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';
import RecheckButton from './RecheckButton.vue';

const store = useSeedrStore();
</script>

<template>
  <div class="text-xs text-content-muted flex items-center gap-2">
    <template v-if="store.status?.running">
      <span v-if="store.portCheck.checking" class="text-content-secondary">Port: Checking...</span>
      <template v-else-if="store.portCheck.result">
        <span>Port:</span>
        <span :class="store.portCheck.result.reachable ? 'text-primary-accent' : 'text-danger-accent'">
          {{ store.portCheck.result.reachable ? 'Open' : 'Closed' }}
        </span>
        <RecheckButton title="Re-check port" />
      </template>
      <template v-else-if="store.portCheck.error">
        <span>Port:</span>
        <span class="text-danger-accent">{{ store.portCheck.error }}</span>
        <RecheckButton title="Retry port check" />
      </template>
      <template v-else>
        <span>Port:</span>
        <RecheckButton title="Check port" />
      </template>
    </template>
    <template v-else>
      <span>Port: &mdash;</span>
    </template>
  </div>
</template>
