import { defineStore } from 'pinia';
import { useSocket } from '@/services/socket';
import { createConfigSlice } from './config';
import { createTorrentsSlice } from './torrents';
import { createEngineSlice } from './engine';
import { createEventsSlice } from './events';
import { bindSocket } from './socket-bindings';

export type { TorrentInfo, SeedrEvent, TorrentStatusFilter } from '@/types';

export const useSeedrStore = defineStore('seedr', () => {
  const { socket, connected } = useSocket();

  const { applyConfig, ...config } = createConfigSlice();
  const { applyWire, clearTorrents, ...torrents } = createTorrentsSlice(config.config);
  const engine = createEngineSlice(torrents.seedingCount);
  const { replaceEvents, pushEvent, ...events } = createEventsSlice();

  bindSocket(socket, {
    state(data) {
      engine.status.value = data;
      if (data.torrents) applyWire(data.torrents);
      engine.actionPending.value = false;
    },
    actionSettled() {
      engine.actionPending.value = false;
    },
    torrentsChanged() {
      torrents.fetchTorrents();
    },
    eventsSnapshot: replaceEvents,
    eventAdded: pushEvent,
    configUpdated: applyConfig,
    disconnected() {
      engine.status.value = null;
      clearTorrents();
    },
  });

  function init() {
    config.fetchConfig();
    config.fetchClients();
    engine.fetchStatus();
    torrents.fetchTorrents();
    config.fetchVersion();
    events.fetchEvents();
  }

  return {
    ...config,
    ...torrents,
    ...engine,
    ...events,
    connected,
    init,
  };
});
