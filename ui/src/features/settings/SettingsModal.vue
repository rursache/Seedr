<script setup lang="ts">
import ModalDialog from '@/components/ui/ModalDialog.vue';
import SettingsForm from './SettingsForm.vue';
import { useSettingsSession } from './useSettingsSession';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();

const session = useSettingsSession(() => props.open, () => emit('close'));
</script>

<template>
  <ModalDialog
    :open="open"
    title="Settings"
    panel-class="overflow-y-auto"
    body-class="p-6"
    @close="emit('close')"
  >
    <template #actions>
      <Transition
        enter-active-class="transition-opacity duration-200"
        leave-active-class="transition-opacity duration-200"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <span
          v-if="session?.saveMessage"
          class="text-sm"
          :class="session.saveMessage.error ? 'text-danger-accent' : 'text-primary-accent'"
        >
          {{ session.saveMessage.text }}
        </span>
      </Transition>
    </template>
    <template #actions-end>
      <button
        @click="session?.save()"
        :disabled="(session?.saving ?? false) || !(session?.formReady ?? false)"
        class="px-4 py-1.5 bg-primary hover:bg-primary-strong disabled:opacity-50 disabled:cursor-not-allowed border border-primary text-on-accent rounded-lg text-xs font-medium transition-colors"
      >
        {{ session?.saving ? 'Saving...' : 'Save' }}
      </button>
    </template>
    <SettingsForm v-if="session" :form="session.form" :warnings="session.warnings" />
  </ModalDialog>
</template>
