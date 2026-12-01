import { computed, ref, type Ref } from 'vue';
import * as api from '@/services/api';
import type { PortCheckStatus, SeedrState } from '@/types';

export function createEngineSlice(seedingCount: Ref<number>) {
  const status = ref<SeedrState | null>(null);
  const actionPending = ref(false);

  const isSeeding = computed(() => !!(status.value?.running && seedingCount.value > 0));

  const portCheck = computed<PortCheckStatus>(
    () => status.value?.portCheck || { checking: false, result: null, error: null }
  );

  async function fetchStatus() {
    try {
      status.value = await api.getStatus();
    } catch (e) {
      console.error('Failed to fetch status:', e);
    }
  }

  async function startSeeding() {
    actionPending.value = true;
    try {
      await api.postStart();
    } catch {
      actionPending.value = false;
    }
  }

  async function stopSeeding() {
    actionPending.value = true;
    try {
      await api.postStop();
    } catch {
      actionPending.value = false;
    }
  }

  async function checkPort() {
    try {
      await api.postPortCheck();
    } catch {}
  }

  return {
    status,
    actionPending,
    isSeeding,
    portCheck,
    fetchStatus,
    startSeeding,
    stopSeeding,
    checkPort,
  };
}
