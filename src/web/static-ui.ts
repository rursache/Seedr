import type { FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export const UI_DIST_DIR = resolve('ui/dist');

export async function registerStaticUi(server: FastifyInstance, root = UI_DIST_DIR): Promise<void> {
  if (!existsSync(root)) return;

  await server.register(fastifyStatic, {
    root,
    prefix: '/',
    wildcard: false,
  });

  server.setNotFoundHandler((_req, reply) => {
    return reply.sendFile('index.html');
  });
}
