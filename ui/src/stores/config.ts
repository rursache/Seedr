import { ref } from 'vue';
import * as api from '@/services/api';
import type { AppConfig, VersionInfo } from '@/types';

export function createConfigSlice() {
  const config = ref<AppConfig | null>(null);
  const configLoaded = ref(false);
  const clients = ref<string[]>([]);
  const versionInfo = ref<VersionInfo | null>(null);

  function applyConfig(cfg: AppConfig) {
    config.value = cfg;
    configLoaded.value = true;
  }

  async function fetchConfig() {
    try {
      applyConfig(await api.getConfig());
    } catch (e) {
      console.error('Failed to fetch config:', e);
    }
  }

  async function updateConfig(updates: Partial<AppConfig>) {
    config.value = await api.putConfig(updates);
  }

  async function fetchVersion() {
    try {
      versionInfo.value = await api.getVersion();
    } catch (e) {
      console.error('Failed to fetch version:', e);
    }
  }

  async function fetchClients() {
    try {
      clients.value = await api.getClients();
    } catch (e) {
      console.error('Failed to fetch clients:', e);
    }
  }

  return {
    config,
    configLoaded,
    clients,
    versionInfo,
    applyConfig,
    fetchConfig,
    updateConfig,
    fetchVersion,
    fetchClients,
  };
}
