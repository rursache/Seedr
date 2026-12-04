<script setup lang="ts">
import GoalEditor from '@/components/ui/GoalEditor.vue';
import { useSeedrStore, type TorrentInfo } from '@/stores/seedr';
import { formatRatio, formatRatioGoal, parseRatioGoal, ratioGoalInput } from './ratio-goal';

const props = defineProps<{ torrent: TorrentInfo }>();
const store = useSeedrStore();
</script>

<template>
  <GoalEditor
    label="Ratio"
    icon="ratio"
    :current="formatRatio(torrent.uploaded, torrent.size)"
    :display="formatRatioGoal(torrent.ratioTarget)"
    :overridden="torrent.ratioTargetOverridden"
    :initial-input="ratioGoalInput(torrent.ratioTarget)"
    step="0.1"
    input-hint="-1 = unlimited"
    auto-hint="Use the goal picked from the Settings range again"
    :edit-hint="torrent.ratioTargetOverridden ? 'Ratio goal set for this torrent, click to edit' : 'Ratio goal picked from the Settings range, click to override'"
    :parse="parseRatioGoal"
    :save="(target) => store.setRatioTarget(props.torrent.infoHash, target)"
  />
</template>
