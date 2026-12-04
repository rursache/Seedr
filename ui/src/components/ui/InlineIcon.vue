<script setup lang="ts">
export type InlineIconName = 'ratio' | 'stopwatch' | 'trash';

defineProps<{ name: InlineIconName; label: string }>();
</script>

<template>
  <svg
    viewBox="0 0 16 16"
    width="13"
    height="13"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="inline-block shrink-0"
    role="img"
    :aria-label="label"
  >
    <title>{{ label }}</title>
    <template v-if="name === 'ratio'">
      <path d="M5 13V3M2.5 5.5 5 3l2.5 2.5" />
      <path d="M11 3v10M8.5 10.5 11 13l2.5-2.5" />
    </template>
    <template v-else-if="name === 'stopwatch'">
      <circle cx="8" cy="9" r="5" />
      <path d="M8 9V6.5M6.5 1.5h3M12 4.5l1-1" />
    </template>
    <template v-else>
      <path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9.5h6.6L12 4" />
      <path d="M6.75 6.5v4.5M9.25 6.5v4.5" />
    </template>
  </svg>
</template>
