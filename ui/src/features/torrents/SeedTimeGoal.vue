<script setup lang="ts">
import GoalEditor from '@/components/ui/GoalEditor.vue';
import { useSeedrStore, type TorrentInfo } from '@/stores/seedr';
import { formatSeedTimeGoal, parseSeedTimeGoal, seedTimeGoalInput } from './seed-time-goal';

const props = defineProps<{ torrent: TorrentInfo }>();
const store = useSeedrStore();
</script>

<template>
  <GoalEditor
    label="Seed goal"
    :display="formatSeedTimeGoal(torrent.minSeedTime, torrent.maxSeedTime)"
    :overridden="torrent.seedTimeOverridden"
    :initial-input="seedTimeGoalInput(torrent.minSeedTime, torrent.maxSeedTime)"
    step="1"
    input-hint="Hours this torrent seeds before it is done, -1 = no limit"
    auto-hint="Use the min and max seed time from Settings again"
    :edit-hint="torrent.seedTimeOverridden ? 'Seed time set for this torrent, click to edit' : 'Seed time from Settings, click to set hours for this torrent'"
    :parse="parseSeedTimeGoal"
    :save="(hours) => store.setSeedTime(props.torrent.infoHash, hours)"
  />
</template>
