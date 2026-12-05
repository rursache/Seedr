import { beforeEach, describe, it, expect } from 'vitest';
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { useTempConfigEnv } from '@tests/helpers/config-env.js';

const env = useTempConfigEnv('client-profiles');

const { listClientFiles, syncBundledClients, latestQbittorrent, pickDefaultClient, NoClientProfilesError } = await import(
  '@src/config/client-profiles.js'
);
const { loadConfig } = await import('@src/config/config-store.js');

describe('listClientFiles', () => {
  it('should list .client files sorted alphabetically', () => {
    writeFileSync(join(env.clientsDir, 'qbittorrent-5.1.4.client'), '{}');
    writeFileSync(join(env.clientsDir, 'deluge-2.1.1.client'), '{}');
    writeFileSync(join(env.clientsDir, 'notaclient.txt'), '{}');

    const files = listClientFiles();
    expect(files).toEqual(['deluge-2.1.1.client', 'qbittorrent-5.1.4.client']);
  });

  it('should return empty array when no clients exist', () => {
    const files = readdirSync(env.clientsDir);
    for (const f of files) rmSync(join(env.clientsDir, f));

    const clients = listClientFiles();
    expect(clients).toEqual([]);
  });
});

describe('default client', () => {
  it('picks the highest qBittorrent version, comparing numbers rather than text', () => {
    expect(
      latestQbittorrent(['qbittorrent-5.1.4.client', 'qbittorrent-5.10.0.client', 'qbittorrent-5.3.1.client', 'deluge-2.1.1.client'])
    ).toBe('qbittorrent-5.10.0.client');
    expect(latestQbittorrent(['qbittorrent-5.2.4.client', 'qbittorrent-5.2.10.client'])).toBe('qbittorrent-5.2.10.client');
  });

  it('ignores qBittorrent files that do not follow the version naming', () => {
    expect(latestQbittorrent(['qbittorrent-custom.client', 'deluge-2.1.1.client'])).toBeNull();
  });

  it('prefers qBittorrent, then falls back to any other profile', () => {
    expect(pickDefaultClient(['deluge-2.1.1.client', 'qbittorrent-5.1.4.client'])).toBe('qbittorrent-5.1.4.client');
    expect(pickDefaultClient(['transmission-3.00.client', 'deluge-2.1.1.client'])).toBe('transmission-3.00.client');
  });

  it('refuses to start without any client profile', () => {
    expect(() => pickDefaultClient([])).toThrow(NoClientProfilesError);
    expect(() => pickDefaultClient([])).toThrow(/No client profiles found/);
  });
});

describe('bundled client profile sync', () => {
  const bundled = readdirSync(resolve('clients')).filter((f) => f.endsWith('.client'));

  beforeEach(() => {
    for (const f of readdirSync(env.clientsDir)) rmSync(join(env.clientsDir, f));
  });

  it('should copy every bundled profile into an empty data directory', () => {
    loadConfig();
    expect(listClientFiles()).toEqual([...bundled].sort());
  });

  it('should add a bundled profile that is missing from an existing install', () => {
    const [first, ...rest] = bundled;
    for (const f of rest) {
      writeFileSync(join(env.clientsDir, f), readFileSync(join(resolve('clients'), f)));
    }
    expect(listClientFiles()).not.toContain(first);

    loadConfig();
    expect(listClientFiles()).toContain(first);
  });

  it('should replace a bundled profile whose contents drifted', () => {
    const target = join(env.clientsDir, bundled[0]!);
    writeFileSync(target, '{"stale":true}');

    loadConfig();

    expect(readFileSync(target, 'utf-8')).toBe(
      readFileSync(join(resolve('clients'), bundled[0]!), 'utf-8')
    );
  });

  it('should leave a custom profile untouched', () => {
    const custom = join(env.clientsDir, 'my-own-client.client');
    writeFileSync(custom, '{"custom":true}');

    loadConfig();

    expect(existsSync(custom)).toBe(true);
    expect(readFileSync(custom, 'utf-8')).toBe('{"custom":true}');
    expect(listClientFiles()).toContain('my-own-client.client');
  });

  const bundledContents = (file: string) => readFileSync(join(resolve('clients'), file), 'utf-8');
  const runningAsRoot = process.getuid?.() === 0;

  it('should leave an up to date profile untouched', () => {
    syncBundledClients();
    const target = join(env.clientsDir, bundled[0]!);
    const before = statSync(target);

    syncBundledClients();

    expect(statSync(target).ino).toBe(before.ino);
    expect(statSync(target).mtimeMs).toBe(before.mtimeMs);
  });

  it('should leave no temporary files behind', () => {
    writeFileSync(join(env.clientsDir, bundled[0]!), '{"stale":true}');

    syncBundledClients();

    expect(readdirSync(env.clientsDir).sort()).toEqual([...bundled].sort());
  });

  it('should write profiles the running user owns and can update', () => {
    syncBundledClients();

    const stats = statSync(join(env.clientsDir, bundled[0]!));
    expect(stats.uid).toBe(process.getuid!());
    expect(stats.mode & 0o600).toBe(0o600);
  });

  it.skipIf(runningAsRoot)('should replace a drifted profile even when the file itself is read only', () => {
    const target = join(env.clientsDir, bundled[0]!);
    writeFileSync(target, '{"stale":true}');
    chmodSync(target, 0o444);

    syncBundledClients();

    expect(readFileSync(target, 'utf-8')).toBe(bundledContents(bundled[0]!));
  });

  it.skipIf(runningAsRoot)('should keep starting with the existing profiles when the folder is not writable', () => {
    const [stale, ...rest] = bundled;
    writeFileSync(join(env.clientsDir, stale!), '{"stale":true}');
    for (const f of rest) writeFileSync(join(env.clientsDir, f), bundledContents(f));
    chmodSync(env.clientsDir, 0o555);

    try {
      expect(() => loadConfig()).not.toThrow();
      expect(readFileSync(join(env.clientsDir, stale!), 'utf-8')).toBe('{"stale":true}');
      expect(listClientFiles()).toEqual([...bundled].sort());
    } finally {
      chmodSync(env.clientsDir, 0o755);
    }
  });
});
