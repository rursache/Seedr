import { afterEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:net';
import { rawGet, withHostFirst } from '@src/tracker/http/http-transport.js';

const PROFILE_HEADERS = { 'User-Agent': 'qBittorrent/5.3.1', 'Accept-Encoding': 'gzip', Connection: 'close' };

const servers: Server[] = [];

function captureServer(respond: (port: number) => string): Promise<{ port: number; requests: string[][] }> {
  return new Promise((resolve) => {
    const requests: string[][] = [];
    const server = createServer((socket) => {
      socket.once('data', (chunk) => {
        requests.push(chunk.toString('latin1').split('\r\n').filter(Boolean));
        socket.end(respond(port));
      });
    });
    let port = 0;
    servers.push(server);
    server.listen(0, '127.0.0.1', () => {
      port = (server.address() as { port: number }).port;
      resolve({ port, requests });
    });
  });
}

const ok = () => 'HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nde';

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

describe('rawGet', () => {
  it('sends Host first, then the profile headers in profile order, like libtorrent', async () => {
    const { port, requests } = await captureServer(ok);

    await rawGet(`http://127.0.0.1:${port}/announce?info_hash=x`, PROFILE_HEADERS, 3000);

    expect(requests[0]).toEqual([
      'GET /announce?info_hash=x HTTP/1.1',
      `Host: 127.0.0.1:${port}`,
      'User-Agent: qBittorrent/5.3.1',
      'Accept-Encoding: gzip',
      'Connection: close',
    ]);
  });

  it('points Host at the new tracker after a redirect', async () => {
    const target = await captureServer(ok);
    const origin = await captureServer(
      () => `HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1:${target.port}/moved\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`
    );

    await rawGet(`http://127.0.0.1:${origin.port}/announce`, PROFILE_HEADERS, 3000);

    expect(target.requests[0]![1]).toBe(`Host: 127.0.0.1:${target.port}`);
  });
});

describe('withHostFirst', () => {
  it('leaves the default port out of Host and keeps any other port', () => {
    expect(withHostFirst(new URL('http://tracker.example/announce'), {})).toEqual({ Host: 'tracker.example' });
    expect(withHostFirst(new URL('https://tracker.example:443/announce'), {})).toEqual({ Host: 'tracker.example' });
    expect(withHostFirst(new URL('https://tracker.example:8443/announce'), {})).toEqual({ Host: 'tracker.example:8443' });
  });

  it('replaces a Host header coming from a profile instead of sending two', () => {
    const headers = withHostFirst(new URL('http://tracker.example/announce'), { host: 'spoofed', 'User-Agent': 'x' });

    expect(Object.entries(headers)).toEqual([
      ['Host', 'tracker.example'],
      ['User-Agent', 'x'],
    ]);
  });
});
