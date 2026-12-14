import type { FastifyInstance } from 'fastify';
import type { AuthConfig } from './auth.js';
import { isRequestAuthenticated, wantsBasicChallenge } from './request-auth.js';
import type { SessionSigner } from './session.js';

declare module 'fastify' {
  interface FastifyContextConfig {
    public?: boolean;
  }
}

export function registerAuthHook(server: FastifyInstance, authConfig: AuthConfig, sessions: SessionSigner): void {
  server.addHook('onRequest', async (request, reply) => {
    const route = request.routeOptions;
    if (route.config?.public) return;
    if (!route.url?.startsWith('/api/')) return;
    if (isRequestAuthenticated(request.headers, request.method, authConfig, sessions)) return;

    if (wantsBasicChallenge(request.headers)) reply.header('WWW-Authenticate', 'Basic realm="Seedr"');
    return reply.status(401).send({ error: 'Unauthorized' });
  });
}
