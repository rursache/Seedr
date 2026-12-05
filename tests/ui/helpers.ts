import { vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { ref, type Ref } from 'vue';

type Handler = (payload?: any) => void;

export class FakeSocket {
  private handlers = new Map<string, Handler[]>();

  on(event: string, handler: Handler) {
    const existing = this.handlers.get(event) || [];
    existing.push(handler);
    this.handlers.set(event, existing);
    return this;
  }

  emitLocal(event: string, payload?: any) {
    for (const handler of this.handlers.get(event) || []) {
      handler(payload);
    }
  }
}

export const socketState: { socket: FakeSocket; connected: Ref<boolean> } = {
  socket: new FakeSocket(),
  connected: ref(true),
};

export function socketModuleMock() {
  return {
    useSocket: () => ({ socket: socketState.socket, connected: socketState.connected }),
  };
}

export function jsonResponse(body: any, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
  };
}

export function resetStoreEnv(): FakeSocket {
  setActivePinia(createPinia());
  socketState.socket = new FakeSocket();
  socketState.connected = ref(true);
  vi.restoreAllMocks();
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({})));
  return socketState.socket;
}

export function fetchMock() {
  return vi.mocked(globalThis.fetch);
}

export function listedTorrent(overrides: Record<string, unknown> = {}) {
  return {
    id: 'entry-1',
    infoHash: 'hash-1',
    name: 'Torrent One',
    fileName: 'one.torrent',
    size: 100,
    uploaded: 0,
    reportedUploaded: 0,
    seeders: 0,
    leechers: 0,
    active: false,
    seeding: false,
    completed: false,
    lastFailureTransient: false,
    tracker: '',
    uploadRate: 0,
    consecutiveFailures: 0,
    addedIndex: 0,
    ratioTarget: null,
    deletesAt: null,
    ...overrides,
  };
}

export function wireTorrent(name: string, infoHash: string, overrides: Record<string, unknown> = {}) {
  return {
    meta: { name, filePath: `/tmp/${name.toLowerCase()}.torrent`, totalSize: 10 },
    seedState: { infoHash, uploaded: 0 },
    reportedUploaded: 0,
    seeders: 1,
    leechers: 1,
    active: true,
    seeding: false,
    completed: false,
    lastFailureTransient: false,
    currentTracker: 't',
    consecutiveFailures: 0,
    ...overrides,
  };
}

export function stateWith(torrents: unknown[], running = true) {
  return {
    running,
    torrents,
    portCheck: { checking: false, result: null, error: null },
  };
}
