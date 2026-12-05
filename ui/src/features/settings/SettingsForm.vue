<script setup lang="ts">
import { useSeedrStore } from '@/stores/seedr';
import ToggleSwitch from '@/components/ui/ToggleSwitch.vue';
import type { AppConfig } from '@/types';
import type { SettingsWarnings } from './settings-validation';
import InterfaceSection from './InterfaceSection.vue';
import ClientEmulationSection from './ClientEmulationSection.vue';
import SeedingRulesSection from './SeedingRulesSection.vue';

defineProps<{ form: AppConfig; warnings: SettingsWarnings }>();

const store = useSeedrStore();
</script>

<template>
  <div>
    <div v-if="!store.configLoaded" class="text-content-muted text-sm py-8 text-center">
      Loading configuration...
    </div>

    <div v-else class="space-y-6">
      <InterfaceSection :form="form" />

      <div class="border-t border-line-subtle pt-5 grid grid-cols-1 md:grid-cols-2 gap-8">
        <ClientEmulationSection :form="form" :warnings="warnings" />
        <SeedingRulesSection :form="form" :warnings="warnings" />
      </div>

      <div class="border-t border-line-subtle pt-5 space-y-3">
        <ToggleSwitch v-model="form.keepTorrentWithZeroLeechers" label="Keep torrents with zero leechers" />
        <ToggleSwitch v-model="form.skipIfNoPeers" label="Skip upload if no peers" />
        <ToggleSwitch v-model="form.allowDuplicateTorrents" label="Allow duplicate torrents with different trackers" />
        <p v-if="form.allowDuplicateTorrents" class="text-xs text-warning-accent">
          Announcing one torrent with several passkeys from the same IP can look like multiple accounts to a private tracker
        </p>
      </div>
    </div>
  </div>
</template>
