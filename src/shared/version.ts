import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface VersionInfo {
  version: string;
  commit: string;
  buildDate: string;
  isTagged: boolean;
}

let cached: VersionInfo | null = null;

export function getVersionInfo(): VersionInfo {
  if (cached) return cached;

  const here = dirname(fileURLToPath(import.meta.url));
  const paths = [
    join(here, '..', 'version.json'),
    join(here, '..', '..', 'src', 'version.json'),
  ];

  for (const p of paths) {
    try {
      const data = JSON.parse(readFileSync(p, 'utf-8'));
      cached = { version: data.version, commit: data.commit, buildDate: data.buildDate, isTagged: data.isTagged ?? false };
      return cached;
    } catch {}
  }

  cached = { version: 'dev', commit: 'unknown', buildDate: 'unknown', isTagged: false };
  return cached;
}
