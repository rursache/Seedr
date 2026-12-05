import { createLogger } from '../shared/logger.js';

const logger = createLogger('scheduler');

export interface ScheduledTask {
  id: string;
  nextRun: number;
}

export class Scheduler {
  private queue: ScheduledTask[] = [];

  schedule(id: string, delayMs: number): void {
    const jitter = 0.9 + Math.random() * 0.2;
    const nextRun = Date.now() + Math.floor(delayMs * jitter);

    this.queue = this.queue.filter((t) => t.id !== id);

    const idx = this.queue.findIndex((t) => t.nextRun > nextRun);
    if (idx === -1) {
      this.queue.push({ id, nextRun });
    } else {
      this.queue.splice(idx, 0, { id, nextRun });
    }

    logger.debug(
      { id: id.slice(0, 8), delayMs: Math.floor(delayMs * jitter) },
      'Scheduled announce'
    );
  }

  getDueTasks(): ScheduledTask[] {
    const now = Date.now();
    const due: ScheduledTask[] = [];

    while (this.queue.length > 0 && this.queue[0]!.nextRun <= now) {
      due.push(this.queue.shift()!);
    }

    return due;
  }

  remove(id: string): void {
    this.queue = this.queue.filter((t) => t.id !== id);
  }

  clear(): void {
    this.queue = [];
  }

  size(): number {
    return this.queue.length;
  }

  getNextRunTime(id: string): number | null {
    const task = this.queue.find((t) => t.id === id);
    return task ? task.nextRun : null;
  }
}
