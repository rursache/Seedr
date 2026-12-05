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
    let reason: string | undefined;
    for (const file of files) {
      try {
        await store.uploadTorrent(file);
        uploaded++;
      } catch (error) {
        failed++;
        reason = error instanceof Error ? error.message : undefined;
      }
    }
    uploading.value = false;
    return uploadSummary(uploaded, failed, reason);
  }

  return { uploading, upload };
}
