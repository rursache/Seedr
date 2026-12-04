import { describe, it, expect } from 'vitest';
import { hostMatches, isPrivateTorrent, shouldSeed, trackerHost } from '@src/engine/tracker-privacy.js';

const lists = (privateTrackers: string[] = [], publicTrackers: string[] = []) => ({
  privateTrackers,
  publicTrackers,
  seedPrivateTorrents: true,
  seedPublicTorrents: false,
});
const meta = (isPrivate: boolean, ...trackers: string[]) => ({ isPrivate, trackers });

describe('trackerHost and hostMatches', () => {
  it('reads the host of http and udp trackers and ignores junk', () => {
    expect(trackerHost('https://Tracker.Example.org:443/announce?passkey=x')).toBe('tracker.example.org');
    expect(trackerHost('udp://open.tracker.io:1337/announce')).toBe('open.tracker.io');
    expect(trackerHost('not a url')).toBeNull();
  });

  it('matches the host itself and its subdomains, not lookalikes', () => {
    expect(hostMatches('tracker.example.org', 'example.org')).toBe(true);
    expect(hostMatches('example.org', 'Example.org ')).toBe(true);
    expect(hostMatches('badexample.org', 'example.org')).toBe(false);
    expect(hostMatches('example.org', '')).toBe(false);
  });
});

describe('isPrivateTorrent', () => {
  it('trusts the private flag', () => {
    expect(isPrivateTorrent(lists(), meta(true, 'https://t.example.org/a'))).toBe(true);
    expect(isPrivateTorrent(lists(), meta(false, 'https://t.example.org/a'))).toBe(false);
  });

  it('treats a whitelisted tracker as private even without the flag', () => {
    expect(isPrivateTorrent(lists(['example.org']), meta(false, 'udp://x.io/a', 'https://t.example.org/a'))).toBe(true);
  });

  it('lets the blacklist win over both the flag and the whitelist', () => {
    const both = lists(['example.org'], ['t.example.org']);
    expect(isPrivateTorrent(both, meta(true, 'https://t.example.org/a'))).toBe(false);
  });
});

describe('shouldSeed', () => {
  it('follows a per torrent override in either direction', () => {
    expect(shouldSeed(lists(), meta(false, 'https://a.io/x'), { privacyOverride: 'private' })).toBe(true);
    expect(shouldSeed(lists(), meta(true, 'https://a.io/x'), { privacyOverride: 'public' })).toBe(false);
    expect(shouldSeed(lists(), meta(true, 'https://a.io/x'), {})).toBe(true);
  });

  it('seeds private and public torrents according to the two Settings switches', () => {
    const policy = (seedPrivateTorrents: boolean, seedPublicTorrents: boolean) => ({
      ...lists(),
      seedPrivateTorrents,
      seedPublicTorrents,
    });
    expect(shouldSeed(policy(false, true), meta(true, 'https://a.io/x'), {})).toBe(false);
    expect(shouldSeed(policy(false, true), meta(false, 'https://a.io/x'), {})).toBe(true);
    expect(shouldSeed(policy(false, false), meta(true, 'https://a.io/x'), { privacyOverride: 'private' })).toBe(true);
  });
});
