<script setup lang="ts">
import NumberField from '@/components/ui/NumberField.vue';
import FieldWarning from '@/components/ui/FieldWarning.vue';
import type { AppConfig } from '@/types';
import type { SettingsWarnings } from './settings-validation';

defineProps<{ form: AppConfig; warnings: SettingsWarnings }>();
</script>

<template>
  <div class="space-y-4">
    <h3 class="text-xs font-semibold text-content-muted uppercase tracking-wider">Seeding Rules</h3>

    <div class="grid grid-cols-2 gap-3">
      <NumberField v-model="form.simultaneousSeed" label="Max Active Torrents" hint="(-1 = all)" min="-1" />
      <NumberField
        v-model="form.seedRotationInterval"
        label="Rotation Interval"
        hint="(minutes)"
        min="1"
        max="999999"
        :disabled="form.simultaneousSeed === -1"
        class="disabled:opacity-40 disabled:cursor-not-allowed"
      />
    </div>
    <FieldWarning :message="warnings.seed" />
    <FieldWarning :message="warnings.rotation" />

    <div class="grid grid-cols-2 gap-3">
      <NumberField v-model="form.minRatioTarget" label="Min Ratio" hint="(-1 = unlimited)" step="0.1" />
      <NumberField v-model="form.maxRatioTarget" label="Max Ratio" hint="(-1 = unlimited)" step="0.1" />
    </div>
    <FieldWarning :message="warnings.ratio" />

    <div class="grid grid-cols-2 gap-3">
      <NumberField v-model="form.minSeedTime" label="Min Seed Time" hint="(hours, -1 = none)" min="-1" />
      <NumberField v-model="form.maxSeedTime" label="Max Seed Time" hint="(hours, -1 = none)" min="-1" />
    </div>
    <FieldWarning :message="warnings.seedTime" />

    <NumberField
      v-model="form.deleteCompletedAfterDays"
      label="Delete After Goal Reached"
      hint="(days, -1 = never)"
      min="-1"
      step="0.5"
    />
    <FieldWarning :message="warnings.autoDelete" />

    <div class="grid grid-cols-2 gap-3">
      <NumberField v-model="form.minLeechers" label="Min Leechers" min="0" />
      <NumberField v-model="form.minSeeders" label="Min Seeders" min="0" />
    </div>
    <FieldWarning :message="warnings.peer" />
  </div>
</template>
