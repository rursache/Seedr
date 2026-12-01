<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { useTheme } from '@/theme/useTheme';
import AppHeader from '@/app/AppHeader.vue';
import AppFooter from '@/app/AppFooter.vue';
import DashboardView from '@/features/dashboard/DashboardView.vue';
import DropZone from '@/features/torrents/DropZone.vue';
import SettingsModal from '@/features/settings/SettingsModal.vue';
import EventLogModal from '@/features/events/EventLogModal.vue';

const store = useSeedrStore();

useTheme();
const showSettings = ref(false);
const showEventLog = ref(false);

onMounted(() => store.init());
</script>

<template>
  <div class="min-h-screen bg-surface">
    <AppHeader @open-settings="showSettings = true" @open-event-log="showEventLog = true" />

    <main class="max-w-7xl mx-auto px-4 py-6">
      <DashboardView />
    </main>

    <AppFooter />

    <DropZone />

    <SettingsModal :open="showSettings" @close="showSettings = false" />

    <EventLogModal :open="showEventLog" @close="showEventLog = false" />
  </div>
</template>
