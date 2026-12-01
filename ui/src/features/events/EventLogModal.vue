<script setup lang="ts">
import ModalDialog from '@/components/ui/ModalDialog.vue';
import EventLog from './EventLog.vue';

defineProps<{ open: boolean }>();
defineEmits<{ close: [] }>();
</script>

<template>
  <ModalDialog
    :open="open"
    title="Event Log"
    panel-class="overflow-hidden flex flex-col"
    body-class="flex-1 overflow-y-auto"
    @close="$emit('close')"
  >
    <EventLog />
  </ModalDialog>
</template>
