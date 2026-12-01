<script setup lang="ts">
import { computed } from 'vue';

defineOptions({ inheritAttrs: false });

const props = defineProps<{ label: string; hint?: string }>();
const model = defineModel<number>({ required: true });

const labelText = computed(() => (props.hint ? `${props.label} ` : props.label));
</script>

<template>
  <div>
    <label class="block text-sm font-medium text-content-strong mb-1">{{ labelText }}<span v-if="hint" class="text-content-faint font-normal ml-1.5">{{ hint }}</span></label>
    <input
      v-model.number="model"
      type="number"
      class="w-full bg-surface-input border border-line rounded-lg px-3 py-2 text-sm text-content focus:outline-none focus:border-primary-strong transition-colors"
      v-bind="$attrs"
    />
  </div>
</template>
