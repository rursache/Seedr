import type { TimedMessage } from '@/composables/useTimedMessage';

export function pickTorrentFiles(files: FileList | File[]): File[] {
  return [...files].filter((f) => f.name.endsWith('.torrent'));
}

export function uploadSummary(uploaded: number, failed: number, reason?: string): TimedMessage {
  if (failed === 1 && uploaded === 0 && reason) return { text: reason, error: true };
  if (failed > 0) return { text: `Uploaded ${uploaded}, failed ${failed}`, error: true };
  if (uploaded === 1) return { text: 'Torrent uploaded', error: false };
  return { text: `${uploaded} torrents uploaded`, error: false };
}
