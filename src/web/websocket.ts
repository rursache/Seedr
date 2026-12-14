import type { Server } from 'socket.io';
import type { SeedManager } from '../engine/seed-manager.js';
import { tokenToBasicAuth, verifyBasicAuth, type AuthConfig } from './auth.js';
import { hasValidSession } from './request-auth.js';
import { isSameOrigin } from './request-origin.js';
import type { SessionSigner } from './session.js';
import { createLogger } from '../shared/logger.js';

const logger = createLogger('websocket');

const BROADCAST_INTERVAL = 1000;

export const FORWARDED_EVENTS = [
  'torrent:added',
  'torrent:removed',
  'torrent:completed',
  'announce:success',
  'announce:failure',
  'config:updated',
  'started',
  'stopped',
] as const;

const UNLOGGED_EVENTS = new Set<string>(['config:updated']);

function useSocketAuth(io: Server, authConfig: AuthConfig, sessions?: SessionSigner): void {
  io.use((socket, next) => {
    const { headers } = socket.handshake;
    if (verifyBasicAuth(headers.authorization, authConfig)) {
      return next();
    }
    if (sessions && hasValidSession(headers, sessions) && isSameOrigin(headers)) {
      return next();
    }
    const token = socket.handshake.auth?.token;
    if (token && verifyBasicAuth(tokenToBasicAuth(token), authConfig)) {
      return next();
    }
    next(new Error('Unauthorized'));
  });
}

export function setupWebSocket(
  io: Server,
  seedManager: SeedManager,
  authConfig?: AuthConfig,
  sessions?: SessionSigner
): void {
  if (authConfig?.enabled) {
    useSocketAuth(io, authConfig, sessions);
  }

  const eventHandlers = new Map<string, (data: unknown) => void>();

  for (const event of FORWARDED_EVENTS) {
    const handler = (data: unknown) => {
      io.emit(event, data);
      if (!UNLOGGED_EVENTS.has(event)) {
        io.emit('event:new', seedManager.eventLog.record(event, data ?? {}));
      }
    };
    eventHandlers.set(event, handler);
    seedManager.on(event, handler);
  }

  let broadcastTimer: ReturnType<typeof setInterval> | null = setInterval(() => {
    if (io.engine.clientsCount > 0) {
      io.emit('state', seedManager.getStatus());
    }
  }, BROADCAST_INTERVAL);

  io.on('connection', (socket) => {
    logger.debug({ id: socket.id }, 'Client connected');

    socket.on('error', (err) => {
      logger.debug({ id: socket.id, err: err.message }, 'Socket error');
    });

    socket.emit('state', seedManager.getStatus());
    socket.emit('events:snapshot', seedManager.eventLog.list());

    socket.on('disconnect', () => {
      logger.debug({ id: socket.id }, 'Client disconnected');
    });
  });

  io.on('close', () => {
    if (broadcastTimer) {
      clearInterval(broadcastTimer);
      broadcastTimer = null;
    }
    for (const [event, handler] of eventHandlers) {
      seedManager.off(event, handler);
    }
    eventHandlers.clear();
  });
}
