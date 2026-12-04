<script setup lang="ts">
import { ref, watch } from 'vue';
import { formatTrackerList, parseTrackerList } from './tracker-list';

defineProps<{ label: string; hint: string }>();
const model = defineModel<string[]>({ required: true });

const text = ref(formatTrackerList(model.value));

watch(model, (hosts) => {
  if (formatTrackerList(parseTrackerList(text.value)) !== formatTrackerList(hosts)) {
    text.value = formatTrackerList(hosts);
  }
});

function update() {
  model.value = parseTrackerList(text.value);
}
</script>

<template>
  <div>
    <label class="block text-sm font-medium text-content-strong mb-1">{{ label }} <span class="text-content-faint font-normal ml-1.5">{{ hint }}</span></label>
    <textarea
      v-model="text"
      rows="3"
      spellcheck="false"
      placeholder="tracker.example.org"
      class="w-full bg-surface-input border border-line rounded-lg px-3 py-2 text-sm text-content font-mono focus:outline-none focus:border-primary-strong transition-colors"
      @input="update"
    />
  </div>
</template>
