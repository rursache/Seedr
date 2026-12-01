import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { registerEventRoutes } from '@src/web/routes/event-routes.js';
import { createMockSeedManager } from '@tests/helpers/web.js';

describe('Event Routes', () => {
  let server: FastifyInstance;
  let mockSM: ReturnType<typeof createMockSeedManager>;

  beforeEach(async () => {
    server = Fastify();
    mockSM = createMockSeedManager();
    registerEventRoutes(server, mockSM);
    await server.ready();
  });

  afterEach(async () => {
    await server.close();
  });

  it('GET /api/events passes a valid limit through and returns the log', async () => {
    const events = [{ id: 2, type: 'announce:success', data: {}, time: 5 }];
    mockSM.eventLog.list.mockReturnValueOnce(events);

    const res = await server.inject({ method: 'GET', url: '/api/events?limit=50' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(events);
    expect(mockSM.eventLog.list).toHaveBeenCalledWith(50);
  });

  it.each(['', '?limit=abc', '?limit=0', '?limit=-5', '?limit=Infinity'])(
    'GET /api/events%s falls back to the default limit',
    async (query) => {
      const res = await server.inject({ method: 'GET', url: `/api/events${query}` });

      expect(res.statusCode).toBe(200);
      expect(mockSM.eventLog.list).toHaveBeenCalledWith();
    }
  );

  it('DELETE /api/events clears the log', async () => {
    const res = await server.inject({ method: 'DELETE', url: '/api/events' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ success: true });
    expect(mockSM.eventLog.clear).toHaveBeenCalledOnce();
  });

  it('DELETE /api/events/:id removes a single event', async () => {
    const res = await server.inject({ method: 'DELETE', url: '/api/events/7' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ success: true });
    expect(mockSM.eventLog.remove).toHaveBeenCalledWith(7);
  });

  it.each(['abc', '0', '-1', '1.5'])('DELETE /api/events/%s is rejected as an invalid id', async (id) => {
    const res = await server.inject({ method: 'DELETE', url: `/api/events/${id}` });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('Invalid event id');
    expect(mockSM.eventLog.remove).not.toHaveBeenCalled();
  });

  it('DELETE /api/events/:id returns 404 when the event does not exist', async () => {
    mockSM.eventLog.remove.mockReturnValueOnce(false);

    const res = await server.inject({ method: 'DELETE', url: '/api/events/99' });

    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('Event not found');
  });
});
