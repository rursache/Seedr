<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useTimedMessage } from '@/composables/useTimedMessage';
import { pickTorrentFiles } from './upload-files';
import { useTorrentUpload } from './useTorrentUpload';

const dragging = ref(false);
const { upload } = useTorrentUpload();
const { message, show } = useTimedMessage();
let dragLeaveTimer: ReturnType<typeof setTimeout> | undefined;

function onDragEnter(e: DragEvent) {
  if (!e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault();
  clearTimeout(dragLeaveTimer);
  dragging.value = true;
}

function onDragLeave() {
  dragLeaveTimer = setTimeout(() => { dragging.value = false; }, 50);
}

async function onDrop(e: DragEvent) {
  dragging.value = false;
  clearTimeout(dragLeaveTimer);

  const files = e.dataTransfer?.files;
  if (!files || files.length === 0) return;

  const torrentFiles = pickTorrentFiles(files);
  if (torrentFiles.length === 0) {
    show('No .torrent files found', { error: true });
    return;
  }

  const summary = await upload(torrentFiles);
  show(summary.text, { error: summary.error });
}

onMounted(() => document.addEventListener('dragenter', onDragEnter));

onUnmounted(() => {
  document.removeEventListener('dragenter', onDragEnter);
  clearTimeout(dragLeaveTimer);
});
</script>

<template>
  <Transition
    enter-active-class="transition-all duration-200"
    leave-active-class="transition-all duration-200"
    enter-from-class="opacity-0 translate-y-2"
    leave-to-class="opacity-0 translate-y-2"
  >
    <div
      v-if="message"
      class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg shadow-lg text-sm font-medium"
      :class="message.error ? 'bg-danger-soft/90 text-danger-brightest' : 'bg-primary-soft/90 text-primary-brightest'"
    >
      {{ message.text }}
    </div>
  </Transition>

  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-150"
      leave-active-class="transition-opacity duration-150"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="dragging"
        class="fixed inset-0 z-[60] flex items-center justify-center bg-surface/80 backdrop-blur-sm"
        @dragover.prevent
        @dragleave="onDragLeave"
        @drop.prevent="onDrop"
      >
        <div class="border-2 border-dashed border-primary-strong/50 rounded-2xl px-16 py-12 text-center pointer-events-none">
          <div class="text-primary-accent text-lg font-semibold">Drop .torrent files</div>
          <div class="text-content-muted text-sm mt-1">Files will be uploaded automatically</div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
