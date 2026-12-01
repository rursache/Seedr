import net from 'node:net';
import { randomInt } from 'node:crypto';
import { createLogger } from '../shared/logger.js';
import { BT_HANDSHAKE_LEN, resolveHandshakeReply, type ConnectionContext } from './handshake.js';
import { ExternalIpMonitor } from './external-ip-monitor.js';

export type { ConnectionContext };

const logger = createLogger('connection');

const PORT_MIN = 49152;
const PORT_MAX = 65534;
const RANDOM_PORT_ATTEMPTS = 3;
const SOCKET_TIMEOUT = 5000;
const CLOSE_DELAY = 100;

export class ConnectionHandler {
  private server: net.Server | null = null;
  private _port = 0;
  private ips = new ExternalIpMonitor();
  private context: ConnectionContext | null = null;

  get port(): number {
    return this._port;
  }

  get externalIp(): string | null {
    return this.ips.externalIp;
  }

  get externalIpv6(): string | null {
    return this.ips.externalIpv6;
  }

  setContext(ctx: ConnectionContext): void {
    this.context = ctx;
  }

  private handleConnection(socket: net.Socket): void {
    socket.on('error', () => {});
    socket.setTimeout(SOCKET_TIMEOUT);

    let buffer = Buffer.alloc(0);

    const cleanup = () => {
      socket.removeAllListeners('data');
      socket.removeAllListeners('timeout');
    };

    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (buffer.length < BT_HANDSHAKE_LEN) return;

      cleanup();

      const reply = resolveHandshakeReply(buffer, this.context);
      if (!reply) {
        socket.end();
        return;
      }

      socket.write(reply, () => {
        setTimeout(() => socket.end(), CLOSE_DELAY);
      });
    });

    socket.once('timeout', () => {
      cleanup();
      socket.end();
    });

    socket.once('close', () => {
      cleanup();
    });
  }

  private listen(port: number): Promise<void> {
    const server = net.createServer((socket) => this.handleConnection(socket));
    this.server = server;

    return new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => reject(err);
      server.on('error', onError);
      server.listen(port, () => {
        server.removeListener('error', onError);
        server.on('error', (err) => {
          logger.error({ err }, 'TCP server error');
        });
        this._port = port;
        logger.info({ port }, 'TCP port bound');
        resolve();
      });
    });
  }

  async start(configuredPort: number): Promise<void> {
    const maxAttempts = configuredPort === 0 ? RANDOM_PORT_ATTEMPTS : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const port = configuredPort === 0 ? randomInt(PORT_MIN, PORT_MAX + 1) : configuredPort;

      try {
        await this.listen(port);
        break;
      } catch (err) {
        this.server = null;
        if ((err as NodeJS.ErrnoException)?.code === 'EADDRINUSE' && attempt < maxAttempts - 1) {
          logger.warn({ port, attempt: attempt + 1 }, 'Port in use, retrying with different port');
          continue;
        }
        throw err;
      }
    }

    await this.ips.start();
  }

  async stop(): Promise<void> {
    this.ips.stop();

    if (this.server) {
      const server = this.server;
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
      this.server = null;
    }

    this.context = null;
    logger.info('Connection handler stopped');
  }
}
