import { ref } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import type { TimedMessage } from '@/composables/useTimedMessage';
import { uploadSummary } from './upload-files';

export function useTorrentUpload() {
  const store = useSeedrStore();
  const uploading = ref(false);

  async function upload(files: File[]): Promise<TimedMessage> {
    uploading.value = true;
    let uploaded = 0;
    let failed = 0;
    for (const file of files) {
      try {
        await store.uploadTorrent(file);
        uploaded++;
      } catch {
        failed++;
      }
    }
    uploading.value = false;
    return uploadSummary(uploaded, failed);
  }

  return { uploading, upload };
}
