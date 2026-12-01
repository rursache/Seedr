import type { FastifyInstance } from 'fastify';
import { getVersionInfo } from '../../shared/version.js';

export function registerVersionRoutes(server: FastifyInstance): void {
  server.get('/api/version', async () => getVersionInfo());
}
