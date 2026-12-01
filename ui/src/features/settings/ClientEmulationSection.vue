<script setup lang="ts">
import { computed } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import SelectField from '@/components/ui/SelectField.vue';
import NumberField from '@/components/ui/NumberField.vue';
import FieldWarning from '@/components/ui/FieldWarning.vue';
import type { AppConfig } from '@/types';
import type { SettingsWarnings } from './settings-validation';

defineProps<{ form: AppConfig; warnings: SettingsWarnings }>();

const store = useSeedrStore();
const clientOptions = computed(() => store.clients.map((c) => ({ value: c, label: c })));
</script>

<template>
  <div class="space-y-4">
    <h3 class="text-xs font-semibold text-content-muted uppercase tracking-wider">Client Emulation</h3>

    <SelectField v-model="form.client" label="Client Profile" :options="clientOptions" />

    <NumberField v-model="form.port" label="Port" min="1" max="65535" placeholder="49152" />
    <FieldWarning :message="warnings.port" />

    <div class="grid grid-cols-2 gap-3">
      <NumberField v-model="form.minUploadRate" label="Min Upload" hint="(KB/s)" min="0" />
      <NumberField v-model="form.maxUploadRate" label="Max Upload" hint="(KB/s)" min="0" />
    </div>
    <FieldWarning :message="warnings.speed" />
  </div>
</template>
