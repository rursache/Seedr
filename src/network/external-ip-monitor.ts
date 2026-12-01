import { resolveExternalIpv4, resolveExternalIpv6 } from './ip-resolver.js';
import { createLogger } from '../shared/logger.js';

const logger = createLogger('connection');

const REFRESH_INTERVAL = 90 * 60 * 1000;
const FAILURE_RETRY_INTERVAL = 5 * 60 * 1000;

export class ExternalIpMonitor {
  private ipv4: string | null = null;
  private ipv6: string | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  get externalIp(): string | null {
    return this.ipv4;
  }

  get externalIpv6(): string | null {
    return this.ipv6;
  }

  async start(): Promise<void> {
    await this.refresh();
    this.schedule(REFRESH_INTERVAL);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private schedule(intervalMs: number): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.refresh(), intervalMs);
  }

  private async refresh(): Promise<void> {
    const [ipv4, ipv6] = await Promise.all([resolveExternalIpv4(), resolveExternalIpv6()]);

    this.ipv4 = ipv4;
    this.ipv6 = ipv6;

    if (this.timer) {
      if (!ipv4) {
        this.schedule(FAILURE_RETRY_INTERVAL);
        logger.warn('IPv4 resolution failed, retrying in 5 minutes');
      } else {
        this.schedule(REFRESH_INTERVAL);
      }
    }

    logger.info({ ipv4, ipv6 }, 'External IPs resolved');
  }
}
