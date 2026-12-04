<script setup lang="ts">
import GoalEditor from '@/components/ui/GoalEditor.vue';
import { useSeedrStore, type TorrentInfo } from '@/stores/seedr';
import { formatDuration } from '@/utils/format';
import { formatSeedTimeGoal, parseSeedTimeGoal, seedTimeGoalInput } from './seed-time-goal';

const props = defineProps<{ torrent: TorrentInfo }>();
const store = useSeedrStore();
</script>

<template>
  <GoalEditor
    label="Seeding time"
    icon="stopwatch"
    :current="formatDuration(torrent.seedTime)"
    :display="formatSeedTimeGoal(torrent.seedTimeTarget)"
    :overridden="torrent.seedTimeOverridden"
    :initial-input="seedTimeGoalInput(torrent.seedTimeTarget)"
    step="1"
    input-hint="Hours this torrent seeds, -1 = no seed time goal"
    auto-hint="Use the seed time picked from the Settings range again"
    :edit-hint="torrent.seedTimeOverridden ? 'Seed time goal set for this torrent, click to edit' : 'Seed time goal picked from the Settings range, click to override'"
    :parse="parseSeedTimeGoal"
    :save="(hours) => store.setSeedTime(props.torrent.infoHash, hours)"
  />
</template>
