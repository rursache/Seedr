import { describe, expect, it } from 'vitest';
import { uniqueTorrentFilename } from '@src/torrents/torrent-filename.js';

describe('uniqueTorrentFilename', () => {
  it('keeps the uploaded name when it is free', () => {
    expect(uniqueTorrentFilename('Release.torrent', () => false)).toBe('Release.torrent');
  });

  it('numbers the copy after the first free slot', () => {
    const taken = new Set(['Release.torrent', 'Release (2).torrent']);

    expect(uniqueTorrentFilename('Release.torrent', (name) => taken.has(name))).toBe('Release (3).torrent');
  });

  it('gives up instead of looping forever', () => {
    expect(() => uniqueTorrentFilename('Release.torrent', () => true)).toThrow(/No free filename/);
  });
});
