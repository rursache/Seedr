<script setup lang="ts">
import { sortIndicator, type SortDir, type SortField } from './torrent-view';

const props = defineProps<{
  title: string;
  subtitle?: string;
  count?: number;
  total: number;
  controls: boolean;
  sortField: SortField;
  sortDir: SortDir;
}>();
const search = defineModel<string>('search', { required: true });
defineEmits<{ sort: [field: SortField] }>();

const indicator = (field: SortField) => sortIndicator(field, props.sortField, props.sortDir);
</script>

<template>
  <div class="px-4 py-3 border-b border-line-subtle flex items-center justify-between gap-3">
    <div class="flex items-baseline gap-2 min-w-0">
      <h2 class="text-sm font-semibold text-content-strong shrink-0">{{ title }}</h2>
      <span v-if="count !== undefined" class="text-xs text-content-muted shrink-0">{{ count }}</span>
      <span v-if="subtitle" class="hidden sm:inline text-xs text-content-faint truncate">{{ subtitle }}</span>
    </div>
    <div v-if="controls" class="flex items-center gap-2 shrink-0">
      <input
        v-if="total >= 5"
        v-model="search"
        type="text"
        placeholder="Search..."
        class="bg-surface-input border border-line rounded-lg px-2.5 py-1 text-xs text-content placeholder-content-faint focus:outline-none focus:border-line-strong w-24 sm:w-36"
      />
      <div v-if="total > 1" class="flex items-center gap-1 text-xs text-content-muted">
        <button
          @click="$emit('sort', 'name')"
          class="px-1.5 py-0.5 rounded transition-colors"
          :class="sortField === 'name' ? 'text-content-strong bg-surface-input' : 'hover:text-content-secondary'"
        >Name{{ indicator('name') }}</button>
        <button
          @click="$emit('sort', 'added')"
          class="px-1.5 py-0.5 rounded transition-colors"
          :class="sortField === 'added' ? 'text-content-strong bg-surface-input' : 'hover:text-content-secondary'"
        >Added{{ indicator('added') }}</button>
      </div>
    </div>
  </div>
</template>
