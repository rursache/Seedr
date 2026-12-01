<script setup lang="ts">
import ToggleSwitch from '@/components/ui/ToggleSwitch.vue';
import SelectField from '@/components/ui/SelectField.vue';
import { COLOR_STYLES, THEMES } from '@/theme/themes';
import type { AppConfig } from '@/types';

defineProps<{ form: AppConfig }>();

const themeOptions = THEMES.map((t) => ({ value: t.id, label: t.label }));
const colorStyleOptions = COLOR_STYLES.map((s) => ({ value: s.id, label: s.label }));
</script>

<template>
  <div class="space-y-3">
    <h3 class="text-xs font-semibold text-content-muted uppercase tracking-wider">Interface</h3>

    <ToggleSwitch v-model="form.showFileName" label="Show filename instead of torrent title" />

    <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
      <SelectField v-model="form.theme" label="Theme" :options="themeOptions" />
      <SelectField v-model="form.colorStyle" label="Color Style" :options="colorStyleOptions" />
    </div>
  </div>
</template>
