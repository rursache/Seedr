<script setup lang="ts">
import EngineStatusCard from './EngineStatusCard.vue';
import TorrentCountsCard from './TorrentCountsCard.vue';
import ExternalIpCard from './ExternalIpCard.vue';
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-[3fr_4fr_3fr] gap-3">
    <EngineStatusCard />
    <TorrentCountsCard />
    <ExternalIpCard class="sm:col-span-2 md:col-span-1" />
  </div>
</template>
