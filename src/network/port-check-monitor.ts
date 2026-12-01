import type { PortCheckStatus } from '../types/index.js';
import { checkPortReachable } from './port-checker.js';

export class PortCheckMonitor {
  private current: PortCheckStatus = { result: null, error: null, checking: false };

  get status(): PortCheckStatus {
    return this.current;
  }

  async run(ip: string | null, port: number): Promise<void> {
    if (!ip || port <= 0) return;

    this.current = { result: null, error: null, checking: true };
    try {
      const result = await checkPortReachable(ip, port);
      this.current = { result, error: null, checking: false };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.current = { result: null, error: msg, checking: false };
    }
  }
}
