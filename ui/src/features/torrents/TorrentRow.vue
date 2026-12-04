<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue';
import { useSeedrStore, type TorrentInfo } from '@/stores/seedr';
import type { PrivacyOverride } from '@/types';
import { formatBytes, formatDuration, formatSpeed } from '@/utils/format';
import { getTorrentStatusBadge } from './torrent-status';
import RatioGoal from './RatioGoal.vue';
import SeedTimeGoal from './SeedTimeGoal.vue';
import TrackerShortcuts from './TrackerShortcuts.vue';
import { formatRatio } from './ratio-goal';

const props = defineProps<{ torrent: TorrentInfo; showFileName: boolean }>();

const store = useSeedrStore();

const status = computed(() =>
  getTorrentStatusBadge(props.torrent, store.status?.running, store.isTorrentEligible(props.torrent))
);

const confirmingRemove = ref(false);
let confirmTimer: ReturnType<typeof setTimeout> | undefined;

onUnmounted(() => clearTimeout(confirmTimer));

function remove() {
  if (confirmingRemove.value) {
    clearTimeout(confirmTimer);
    confirmingRemove.value = false;
    store.removeTorrent(props.torrent.infoHash);
    return;
  }
  confirmingRemove.value = true;
  clearTimeout(confirmTimer);
  confirmTimer = setTimeout(() => { confirmingRemove.value = false; }, 3000);
}

function setPrivacy(privacy: PrivacyOverride | null) {
  store.setPrivacy(props.torrent.infoHash, privacy);
}

function announce() {
  store.forceAnnounce(props.torrent.infoHash);
}
</script>

<template>
  <div class="px-4 py-3 hover:bg-surface-input/50 transition-colors border-t border-line-subtle">
    <div class="flex items-center justify-between gap-3">
      <div
        class="text-base font-medium text-content truncate"
        :title="showFileName ? torrent.name : torrent.fileName"
      >{{ showFileName ? torrent.fileName : torrent.name }}</div>
      <span class="text-xs px-2 py-0.5 rounded shrink-0" :class="status.class" :title="status.title">
        {{ status.label }}
      </span>
    </div>
    <div class="flex flex-wrap items-center justify-between mt-1.5 gap-y-1.5">
      <div class="flex items-center flex-wrap gap-x-3 gap-y-1 text-[0.8rem] text-content-muted">
        <TrackerShortcuts :torrent="torrent" />
        <span>{{ formatBytes(torrent.size) }}</span>
        <span v-if="torrent.seeding || torrent.completed">
          <span class="text-primary-accent">S:{{ torrent.seeders }}</span>
          <span class="mx-1">/</span>
          <span class="text-warning-accent">L:{{ torrent.leechers }}</span>
        </span>
        <span v-else class="text-content-faint">S:-- / L:--</span>
        <span class="text-info-accent">{{ torrent.seeding && !torrent.completed ? formatSpeed(torrent.uploadRate || 0) : '--' }}</span>
        <span title="Local simulated upload">Local: {{ formatBytes(torrent.uploaded) }}</span>
        <span class="hidden sm:inline text-content-faint" title="Reported to tracker">Reported: {{ formatBytes(torrent.reportedUploaded) }}</span>
        <span title="Local simulated upload divided by size">Ratio: {{ formatRatio(torrent.uploaded, torrent.size) }}</span>
        <RatioGoal :torrent="torrent" />
        <span title="Time spent seeding">Seeded: {{ formatDuration(torrent.seedTime) }}</span>
        <SeedTimeGoal :torrent="torrent" />
        <span v-if="torrent.deletesAt !== null" class="text-danger-accent" title="Deleted automatically after its goal, see Settings">
          Deletes in {{ formatDuration(Math.max(0, torrent.deletesAt - Date.now())) }}
        </span>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button
          v-if="torrent.skippedPublic"
          @click="setPrivacy('private')"
          class="text-xs text-content-muted hover:text-primary-accent bg-primary-strong/5 hover:bg-primary-strong/10 border border-primary-strong/10 hover:border-primary-strong/20 px-2.5 py-1 rounded-lg transition-all"
          title="Public tracker: not seeded and deleted after the delay. Click to seed it like a private one"
        >Seed anyway</button>
        <button
          v-else-if="torrent.privacyOverride === 'private'"
          @click="setPrivacy(null)"
          class="text-xs text-content-muted hover:text-content-strong bg-surface-input border border-line/50 px-2.5 py-1 rounded-lg transition-all"
          title="Seeded anyway. Click to go back to the automatic private or public detection"
        >Auto detect</button>
        <button
          v-if="torrent.active && store.status?.running"
          @click="announce"
          class="text-xs text-content-muted hover:text-info-accent bg-info-strong/5 hover:bg-info-strong/10 border border-info-strong/10 hover:border-info-strong/20 px-2.5 py-1 rounded-lg transition-all"
        >
          <span class="hidden sm:inline">Force </span>Announce
        </button>
        <button
          @click="remove"
          class="text-xs px-2.5 py-1 rounded-lg transition-all"
          :class="confirmingRemove
            ? 'text-danger-accent bg-danger-strong/20 border border-danger-strong/40'
            : 'text-content-muted hover:text-danger-accent bg-danger-strong/5 hover:bg-danger-strong/10 border border-danger-strong/10 hover:border-danger-strong/20'"
        >
          {{ confirmingRemove ? 'Delete file?' : 'Remove' }}
        </button>
      </div>
    </div>
  </div>
</template>
