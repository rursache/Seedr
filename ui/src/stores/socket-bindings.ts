import type { AppConfig, SeedrEvent, SeedrState } from '@/types';

export interface SocketLike {
  on(event: string, listener: (...args: any[]) => void): unknown;
}

export interface SocketHandlers {
  state(data: SeedrState): void;
  actionSettled(): void;
  torrentsChanged(): void;
  eventsSnapshot(records: SeedrEvent[]): void;
  eventAdded(record: SeedrEvent): void;
  configUpdated(cfg: AppConfig): void;
  disconnected(): void;
}

export function bindSocket(socket: SocketLike, h: SocketHandlers): void {
  socket.on('state', (data: SeedrState) => h.state(data));
  socket.on('started', () => h.actionSettled());
  socket.on('stopped', () => h.actionSettled());
  socket.on('torrent:added', () => h.torrentsChanged());
  socket.on('torrent:removed', () => h.torrentsChanged());
  socket.on('events:snapshot', (records: SeedrEvent[]) => h.eventsSnapshot(records));
  socket.on('event:new', (record: SeedrEvent) => h.eventAdded(record));
  socket.on('config:updated', (cfg: AppConfig) => h.configUpdated(cfg));
  socket.on('disconnect', () => h.disconnected());
}
