let handler: (() => void) | null = null;

export function onSessionExpired(next: (() => void) | null): void {
  handler = next;
}

export function notifySessionExpired(): void {
  handler?.();
}
