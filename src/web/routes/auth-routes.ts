import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { safeEqual, type AuthConfig } from '../auth.js';
import { serializeCookie } from '../cookies.js';
import type { LoginLimiter } from '../login-limiter.js';
import { isSameOrigin } from '../request-origin.js';
import { isRequestAuthenticated } from '../request-auth.js';
import { SESSION_COOKIE, type SessionSigner } from '../session.js';
import { createLogger } from '../../shared/logger.js';

const logger = createLogger('auth');

const loginBody = z.object({
  username: z.string().max(1024),
  password: z.string().max(1024),
});

export interface AuthRouteDeps {
  authConfig: AuthConfig;
  sessions: SessionSigner;
  limiter: LoginLimiter;
}

const PUBLIC = { config: { public: true } };

function isSecure(request: FastifyRequest): boolean {
  return request.protocol === 'https';
}

function setSessionCookie(reply: FastifyReply, request: FastifyRequest, token: string, maxAgeSeconds: number): void {
  reply.header('Set-Cookie', serializeCookie(SESSION_COOKIE, token, { maxAgeSeconds, secure: isSecure(request) }));
}

function credentialsMatch(username: string, password: string, config: AuthConfig): boolean {
  const userMatch = safeEqual(username, config.username);
  const passMatch = safeEqual(password, config.password);
  return userMatch && passMatch;
}

export function registerAuthRoutes(server: FastifyInstance, deps: AuthRouteDeps): void {
  const { authConfig, sessions, limiter } = deps;

  server.get('/api/auth/session', PUBLIC, async (request) => ({
    enabled: authConfig.enabled,
    authenticated: isRequestAuthenticated(request.headers, 'GET', authConfig, sessions),
  }));

  server.post('/api/auth/login', PUBLIC, async (request, reply) => {
    if (!authConfig.enabled) return { authenticated: true };
    if (!isSameOrigin(request.headers)) return reply.status(403).send({ error: 'Cross-origin login refused' });

    const retryAfterMs = limiter.retryAfterMs(request.ip);
    if (retryAfterMs > 0) {
      reply.header('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
      return reply.status(429).send({ error: 'Too many failed attempts, try again later' });
    }

    const parsed = loginBody.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'Username and password are required' });

    if (!credentialsMatch(parsed.data.username, parsed.data.password, authConfig)) {
      limiter.recordFailure(request.ip);
      logger.warn({ ip: request.ip }, 'Failed login attempt');
      return reply.status(401).send({ error: 'Invalid username or password' });
    }

    limiter.reset(request.ip);
    const { token, maxAgeSeconds } = sessions.issue();
    setSessionCookie(reply, request, token, maxAgeSeconds);
    logger.info({ ip: request.ip }, 'Signed in');
    return { authenticated: true };
  });

  server.post('/api/auth/logout', PUBLIC, async (request, reply) => {
    setSessionCookie(reply, request, '', 0);
    return reply.status(204).send();
  });
}
