export const CHUNK_SIZE = 16384;

export class UploadLedger {
  private accumulated = new Map<string, number>();

  track(id: string): void {
    if (!this.accumulated.has(id)) {
      this.accumulated.set(id, 0);
    }
  }

  forget(id: string): void {
    this.accumulated.delete(id);
  }

  add(id: string, bytes: number): void {
    this.accumulated.set(id, this.get(id) + bytes);
  }

  get(id: string): number {
    return this.accumulated.get(id) || 0;
  }

  consume(id: string): number {
    const bytes = this.get(id);
    const rounded = Math.floor(bytes / CHUNK_SIZE) * CHUNK_SIZE;
    this.accumulated.set(id, bytes - rounded);
    return rounded;
  }

  restore(id: string, bytes: number): void {
    if (bytes <= 0) return;
    this.add(id, bytes);
  }

  snapshot(): Map<string, number> {
    return new Map(this.accumulated);
  }
}
