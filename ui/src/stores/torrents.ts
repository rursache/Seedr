import { computed, ref, type Ref } from 'vue';
import * as api from '@/services/api';
import type { UploadResult } from '@/services/api';
import type { AppConfig, PrivacyOverride, TorrentInfo, TorrentStatus, TorrentStatusFilter, TorrentStatusWire } from '@/types';
import { hasStatus, isEligible } from '@/features/torrents/eligibility';
import { fromWire } from '@/features/torrents/torrent-wire';

export function createTorrentsSlice(config: Ref<AppConfig | null>) {
  const torrents = ref<TorrentInfo[]>([]);
  const statusFilter = ref<TorrentStatusFilter>(null);

  function isTorrentEligible(t: TorrentInfo): boolean {
    return isEligible(t, config.value);
  }

  function matchesStatus(t: TorrentInfo, status: TorrentStatus): boolean {
    return hasStatus(t, status, isTorrentEligible(t));
  }

  function toggleStatusFilter(status: TorrentStatus) {
    statusFilter.value = statusFilter.value === status ? null : status;
  }

  const countWith = (status: TorrentStatus) =>
    computed(() => torrents.value.filter((t) => matchesStatus(t, status)).length);

  const activeCount = computed(() => torrents.value.filter((t) => t.active).length);
  const seedingCount = countWith('seeding');
  const waitingCount = countWith('waiting');
  const errorCount = countWith('error');
  const completedCount = countWith('completed');

  function applyWire(list: TorrentStatusWire[]) {
    torrents.value = list.map(fromWire);
  }

  function clearTorrents() {
    torrents.value = [];
  }

  async function fetchTorrents() {
    try {
      torrents.value = await api.getTorrents();
    } catch (e) {
      console.error('Failed to fetch torrents:', e);
    }
  }

  async function uploadTorrent(file: File): Promise<UploadResult> {
    const result = await api.postTorrent(file);
    await fetchTorrents();
    return result;
  }

  async function forceAnnounce(infoHash: string) {
    try {
      await api.postAnnounce(infoHash);
    } catch {}
  }

  async function setRatioTarget(infoHash: string, ratioTarget: number | null): Promise<boolean> {
    try {
      await api.putRatioTarget(infoHash, ratioTarget);
      return true;
    } catch {
      return false;
    }
  }

  async function setSeedTime(infoHash: string, seedTime: number | null): Promise<boolean> {
    try {
      await api.putSeedTime(infoHash, seedTime);
      return true;
    } catch {
      return false;
    }
  }

  async function setPrivacy(infoHash: string, privacy: PrivacyOverride | null): Promise<boolean> {
    try {
      await api.putPrivacy(infoHash, privacy);
      return true;
    } catch {
      return false;
    }
  }

  async function removeTorrent(infoHash: string) {
    torrents.value = torrents.value.filter((t) => t.infoHash !== infoHash);
    try {
      await api.deleteTorrent(infoHash);
    } catch {
      await fetchTorrents();
    }
  }

  return {
    torrents,
    statusFilter,
    toggleStatusFilter,
    matchesStatus,
    isTorrentEligible,
    activeCount,
    seedingCount,
    waitingCount,
    errorCount,
    completedCount,
    applyWire,
    clearTorrents,
    fetchTorrents,
    uploadTorrent,
    forceAnnounce,
    removeTorrent,
    setRatioTarget,
    setSeedTime,
    setPrivacy,
  };
}
