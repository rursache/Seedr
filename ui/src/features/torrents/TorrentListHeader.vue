<script setup lang="ts">
import { sortIndicator, type SortDir, type SortField } from './torrent-view';

const props = defineProps<{ count: number; sortField: SortField; sortDir: SortDir }>();
const search = defineModel<string>('search', { required: true });
defineEmits<{ sort: [field: SortField] }>();

const indicator = (field: SortField) => sortIndicator(field, props.sortField, props.sortDir);
</script>

<template>
  <div class="px-4 py-3 border-b border-line-subtle flex items-center justify-between gap-3">
    <h2 class="text-sm font-semibold text-content-strong shrink-0">Torrents</h2>
    <div class="flex items-center gap-2">
      <input
        v-if="count >= 5"
        v-model="search"
        type="text"
        placeholder="Search..."
        class="bg-surface-input border border-line rounded-lg px-2.5 py-1 text-xs text-content placeholder-content-faint focus:outline-none focus:border-line-strong w-24 sm:w-36"
      />
      <div v-if="count > 1" class="flex items-center gap-1 text-xs text-content-muted">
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
