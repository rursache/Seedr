export function trackerHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url || 'Unknown';
  }
}

export function trackerName(hostname: string): string {
  const stripped = hostname.replace(/^(tracker[0-9]*|announce|tr|www)\./, '');
  const parts = stripped.split('.');
  const name = parts.length >= 2 ? parts[parts.length - 2]! : parts[0]!;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
