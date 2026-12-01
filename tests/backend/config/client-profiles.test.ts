import { beforeEach, describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { useTempConfigEnv } from '@tests/helpers/config-env.js';

const env = useTempConfigEnv('client-profiles');

const { listClientFiles } = await import('@src/config/client-profiles.js');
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
});
