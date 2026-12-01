<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<template>
  <div class="bg-surface-raised rounded-xl border border-line-subtle p-3 md:p-4">
    <div v-if="$slots.aside" class="flex items-center justify-between gap-2">
      <div class="text-xs text-content-muted uppercase tracking-wide">{{ title }}</div>
      <slot name="aside" />
    </div>
    <div v-else class="text-xs text-content-muted uppercase tracking-wide">{{ title }}</div>
    <slot />
  </div>
</template>
