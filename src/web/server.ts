import Fastify from 'fastify';
import fastifyCors from '@fastify/cors';
import fastifyMultipart from '@fastify/multipart';
import { Server } from 'socket.io';
import type { SeedManager } from '../engine/seed-manager.js';
import { registerConfigRoutes } from './routes/config-routes.js';
import { registerTorrentRoutes } from './routes/torrent-routes.js';
import { registerControlRoutes } from './routes/control-routes.js';
import { registerEventRoutes } from './routes/event-routes.js';
import { registerVersionRoutes } from './routes/version-routes.js';
import { getAuthConfig } from './auth.js';
import { registerAuthHook } from './auth-hook.js';
import { LoginLimiter } from './login-limiter.js';
import { SessionSigner } from './session.js';
import { registerAuthRoutes } from './routes/auth-routes.js';
import { registerStaticUi } from './static-ui.js';
import { setupWebSocket } from './websocket.js';
import { createLogger } from '../shared/logger.js';

const logger = createLogger('web');

const HOST = process.env['HOST'] || '0.0.0.0';
const PORT = parseInt(process.env['WEB_PORT'] || '8080', 10);
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export interface WebServerOptions {
  uiDir?: string;
}

export async function startWebServer(seedManager: SeedManager, options: WebServerOptions = {}) {
  const server = Fastify({ logger: false });
  const authConfig = getAuthConfig();

  await server.register(fastifyCors, { origin: true });
  await server.register(fastifyMultipart, { limits: { fileSize: MAX_UPLOAD_BYTES } });

  const sessions = new SessionSigner();

  if (authConfig.enabled) {
    registerAuthHook(server, authConfig, sessions);
    logger.info('Authentication enabled');
  }

  await registerStaticUi(server, options.uiDir);

  registerAuthRoutes(server, { authConfig, sessions, limiter: new LoginLimiter() });
  registerVersionRoutes(server);
  registerConfigRoutes(server, seedManager);
  registerTorrentRoutes(server, seedManager);
  registerControlRoutes(server, seedManager);
  registerEventRoutes(server, seedManager);

  const io = new Server(server.server, {
    cors: { origin: '*' },
  });

  setupWebSocket(io, seedManager, authConfig, sessions);

  await server.listen({ port: PORT, host: HOST });
  logger.info({ host: HOST, port: PORT }, 'Web server listening');

  return { server, io };
}
