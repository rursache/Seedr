export function parseTrackerList(text: string): string[] {
  const hosts = text
    .split(/[\s,]+/)
    .map((entry) => entry.trim().toLowerCase())
    .map((entry) => {
      try {
        return entry.includes('://') ? new URL(entry).hostname : entry;
      } catch {
        return entry;
      }
    })
    .filter(Boolean);
  return [...new Set(hosts)];
}

export function formatTrackerList(hosts: string[]): string {
  return hosts.join('\n');
}
