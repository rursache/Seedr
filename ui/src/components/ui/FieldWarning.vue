<script setup lang="ts">
defineProps<{ message: string | null }>();
</script>

<template>
  <p v-if="message" class="text-xs text-warning-accent -mt-2">{{ message }}</p>
</template>
