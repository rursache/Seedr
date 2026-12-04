<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { useSeedrStore, type TorrentInfo } from '@/stores/seedr';
import { formatRatioGoal, parseRatioGoal, ratioGoalInput } from './ratio-goal';

const props = defineProps<{ torrent: TorrentInfo }>();

const store = useSeedrStore();
const editing = ref(false);
const draft = ref('');
const invalid = ref(false);
const saving = ref(false);
const input = ref<HTMLInputElement | null>(null);

async function startEditing() {
  draft.value = ratioGoalInput(props.torrent.ratioTarget);
  invalid.value = false;
  editing.value = true;
  await nextTick();
  input.value?.select();
}

async function apply(target: number | null) {
  saving.value = true;
  const ok = await store.setRatioTarget(props.torrent.infoHash, target);
  saving.value = false;
  if (ok) editing.value = false;
  else invalid.value = true;
}

function save() {
  const target = parseRatioGoal(draft.value);
  if (target === undefined) {
    invalid.value = true;
    return;
  }
  void apply(target);
}
</script>

<template>
  <span v-if="!editing" class="inline-flex items-center gap-1">
    <button
      @click="startEditing"
      class="hover:text-content-strong underline decoration-dotted decoration-line underline-offset-2 transition-colors"
      :title="torrent.ratioTargetOverridden ? 'Ratio goal set for this torrent, click to edit' : 'Ratio goal picked from the Settings range, click to override'"
    >Goal: {{ formatRatioGoal(torrent.ratioTarget) }}</button>
    <span v-if="torrent.ratioTargetOverridden" class="text-[0.7rem] text-content-faint">(custom)</span>
  </span>
  <span v-else class="inline-flex items-center gap-1.5">
    <span>Goal:</span>
    <input
      ref="input"
      v-model="draft"
      type="number"
      step="0.1"
      title="-1 = unlimited"
      class="w-20 bg-surface-input border rounded px-1.5 py-0.5 text-xs text-content focus:outline-none transition-colors"
      :class="invalid ? 'border-danger-strong' : 'border-line focus:border-primary-strong'"
      @input="invalid = false"
      @keydown.enter="save"
      @keydown.esc="editing = false"
    />
    <button :disabled="saving" @click="save" class="text-xs text-primary-accent hover:underline disabled:opacity-40">Save</button>
    <button
      v-if="torrent.ratioTargetOverridden"
      :disabled="saving"
      @click="apply(null)"
      class="text-xs text-content-muted hover:underline disabled:opacity-40"
      title="Use the goal picked from the Settings range again"
    >Auto</button>
    <button @click="editing = false" class="text-xs text-content-faint hover:underline">Cancel</button>
  </span>
</template>
