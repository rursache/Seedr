const CONNECTION_REUSE_MS = 55_000;
const CONNECTION_EXPIRY_MS = 60_000;

interface ConnectionState {
  connectionId: bigint;
  timestamp: number;
}

const connectionCache = new Map<string, ConnectionState>();

export function getCachedConnection(cacheKey: string, now = Date.now()): bigint | null {
  for (const [key, state] of connectionCache) {
    if (now - state.timestamp > CONNECTION_EXPIRY_MS) connectionCache.delete(key);
  }

  const cached = connectionCache.get(cacheKey);
  return cached && now - cached.timestamp < CONNECTION_REUSE_MS ? cached.connectionId : null;
}

export function cacheConnection(cacheKey: string, connectionId: bigint): void {
  connectionCache.set(cacheKey, { connectionId, timestamp: Date.now() });
}
