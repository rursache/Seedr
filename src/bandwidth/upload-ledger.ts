export const CHUNK_SIZE = 16384;

export class UploadLedger {
  private accumulated = new Map<string, number>();

  track(infoHash: string): void {
    if (!this.accumulated.has(infoHash)) {
      this.accumulated.set(infoHash, 0);
    }
  }

  forget(infoHash: string): void {
    this.accumulated.delete(infoHash);
  }

  add(infoHash: string, bytes: number): void {
    this.accumulated.set(infoHash, this.get(infoHash) + bytes);
  }

  get(infoHash: string): number {
    return this.accumulated.get(infoHash) || 0;
  }

  consume(infoHash: string): number {
    const bytes = this.get(infoHash);
    const rounded = Math.floor(bytes / CHUNK_SIZE) * CHUNK_SIZE;
    this.accumulated.set(infoHash, bytes - rounded);
    return rounded;
  }

  restore(infoHash: string, bytes: number): void {
    if (bytes <= 0) return;
    this.add(infoHash, bytes);
  }

  snapshot(): Map<string, number> {
    return new Map(this.accumulated);
  }
}
