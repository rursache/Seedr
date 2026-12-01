<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import StatCard from '@/components/ui/StatCard.vue';
import PortCheckIndicator from './PortCheckIndicator.vue';
import { IP_FAMILY_LABEL, canShowIpv6, externalAddress, shownFamily, type IpFamily } from './external-ip';

const store = useSeedrStore();
const preferred = ref<IpFamily>('ipv4');

const family = computed(() => shownFamily(store.status, preferred.value));
const address = computed(() => externalAddress(store.status, preferred.value));
const canToggle = computed(() => canShowIpv6(store.status));
const nextFamily = computed<IpFamily>(() => (family.value === 'ipv4' ? 'ipv6' : 'ipv4'));

function toggle() {
  preferred.value = nextFamily.value;
}
</script>

<template>
  <StatCard title="External IP">
    <template #aside>
      <PortCheckIndicator />
    </template>
    <div class="mt-1 flex items-baseline justify-between gap-3">
      <div class="flex items-baseline gap-2 min-w-0">
        <div
          class="font-semibold text-content-strong truncate"
          :class="family === 'ipv6' ? 'text-sm md:text-base' : 'text-base md:text-lg'"
          :title="address"
        >
          {{ address }}
        </div>
        <button
          v-if="canToggle"
          @click="toggle"
          :title="`Show ${IP_FAMILY_LABEL[nextFamily]} address`"
          class="shrink-0 px-1.5 py-0.5 rounded border border-line text-[10px] font-medium leading-none text-content-muted hover:text-content-strong hover:border-line-strong transition-colors"
        >
          {{ IP_FAMILY_LABEL[family] }}
        </button>
      </div>
      <div v-if="store.status?.running" class="text-base md:text-lg font-semibold text-content-strong shrink-0">{{ store.status.port }}</div>
      <div v-else class="text-base md:text-lg font-semibold text-content-muted shrink-0">&mdash;</div>
    </div>
  </StatCard>
</template>
