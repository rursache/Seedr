<script setup lang="ts">
import { ref } from 'vue';
import { useTimedMessage } from '@/composables/useTimedMessage';
import { pickTorrentFiles } from './upload-files';
import { useTorrentUpload } from './useTorrentUpload';

const fileInput = ref<HTMLInputElement | null>(null);
const dragOver = ref(false);
const { uploading, upload } = useTorrentUpload();
const { message, show } = useTimedMessage();

function openFilePicker() {
  fileInput.value?.click();
}

async function handleFiles(files: FileList | null) {
  if (!files || files.length === 0) return;

  const torrentFiles = pickTorrentFiles(files);
  if (torrentFiles.length === 0) {
    show('No .torrent files selected', { error: true });
    return;
  }

  const summary = await upload(torrentFiles);
  if (fileInput.value) fileInput.value.value = '';
  show(summary.text, { error: summary.error });
}

function onFileChange(e: Event) {
  handleFiles((e.target as HTMLInputElement).files);
}

function onDrop(e: DragEvent) {
  dragOver.value = false;
  handleFiles(e.dataTransfer?.files ?? null);
}
</script>

<template>
  <div
    class="relative"
    @dragover.prevent="dragOver = true"
    @dragleave="dragOver = false"
    @drop.prevent="onDrop"
  >
    <button
      @click="openFilePicker"
      :disabled="uploading"
      class="px-3 py-1.5 bg-surface-input hover:bg-surface-hover border border-line disabled:opacity-50 text-content-strong hover:text-content rounded-lg text-xs font-medium transition-colors"
      :class="{ 'border-primary-strong bg-primary-soft/20': dragOver }"
    >
      <span class="hidden md:inline">{{ uploading ? 'Uploading...' : 'Add Torrent' }}</span>
      <span class="md:hidden">{{ uploading ? '...' : 'Add' }}</span>
    </button>
    <input
      ref="fileInput"
      type="file"
      accept=".torrent"
      multiple
      class="hidden"
      @change="onFileChange"
    />
    <Transition
      enter-active-class="transition-all duration-200"
      leave-active-class="transition-all duration-200"
      enter-from-class="opacity-0 translate-y-1"
      leave-to-class="opacity-0 translate-y-1"
    >
      <span
        v-if="message"
        class="absolute top-full right-0 mt-2 whitespace-nowrap text-xs px-2 py-1 rounded shadow-lg"
        :class="message.error ? 'bg-danger-soft/90 text-danger-bright' : 'bg-primary-soft/90 text-primary-bright'"
      >
        {{ message.text }}
      </span>
    </Transition>
  </div>
</template>
