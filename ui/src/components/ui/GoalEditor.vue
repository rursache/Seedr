<script setup lang="ts">
import { nextTick, ref } from 'vue';
import InlineIcon, { type InlineIconName } from './InlineIcon.vue';

const props = defineProps<{
  label: string;
  icon: InlineIconName;
  current: string;
  display: string;
  overridden: boolean;
  initialInput: string;
  step: string;
  inputHint: string;
  autoHint: string;
  editHint: string;
  parse: (input: string) => number | null | undefined;
  save: (value: number | null) => Promise<boolean>;
}>();

const editing = ref(false);
const draft = ref('');
const invalid = ref(false);
const saving = ref(false);
const input = ref<HTMLInputElement | null>(null);

async function startEditing() {
  draft.value = props.initialInput;
  invalid.value = false;
  editing.value = true;
  await nextTick();
  input.value?.select();
}

async function apply(value: number | null) {
  saving.value = true;
  const ok = await props.save(value);
  saving.value = false;
  if (ok) editing.value = false;
  else invalid.value = true;
}

function submit() {
  const value = props.parse(draft.value);
  if (value === undefined) {
    invalid.value = true;
    return;
  }
  void apply(value);
}
</script>

<template>
  <span v-if="!editing" class="inline-flex items-center gap-1">
    <InlineIcon :name="icon" :label="label" />
    <span :title="label">{{ current }} /</span>
    <button
      @click="startEditing"
      class="hover:text-content-strong underline decoration-dotted decoration-line underline-offset-2 transition-colors"
      :title="editHint"
    >{{ display }}</button>
    <span v-if="overridden" class="text-[0.7rem] text-content-faint">(custom)</span>
  </span>
  <span v-else class="inline-flex items-center gap-1.5">
    <InlineIcon :name="icon" :label="label" />
    <span :title="label">{{ current }} /</span>
    <input
      ref="input"
      v-model="draft"
      type="number"
      :step="step"
      :title="inputHint"
      class="w-20 bg-surface-input border rounded px-1.5 py-0.5 text-xs text-content focus:outline-none transition-colors"
      :class="invalid ? 'border-danger-strong' : 'border-line focus:border-primary-strong'"
      @input="invalid = false"
      @keydown.enter="submit"
      @keydown.esc="editing = false"
    />
    <button :disabled="saving" @click="submit" class="text-xs text-primary-accent hover:underline disabled:opacity-40">Save</button>
    <button
      v-if="overridden"
      :disabled="saving"
      @click="apply(null)"
      class="text-xs text-content-muted hover:underline disabled:opacity-40"
      :title="autoHint"
    >Auto</button>
    <button @click="editing = false" class="text-xs text-content-faint hover:underline">Cancel</button>
  </span>
</template>
