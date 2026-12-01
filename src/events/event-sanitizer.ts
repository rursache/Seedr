const MAX_STRING = 500;
const MAX_KEYS = 24;
const MAX_DEPTH = 2;

export function clampEventData(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  }
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return undefined;
  if (Array.isArray(value)) {
    return value.slice(0, MAX_KEYS).map((v) => clampEventData(v, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>).slice(0, MAX_KEYS)) {
    const clamped = clampEventData(v, depth + 1);
    if (clamped !== undefined) out[key] = clamped;
  }
  return out;
}
