import { describe, expect, it } from 'vitest';
import { torrentEntryId } from '@src/torrents/torrent-identity.js';

const infoHash = Buffer.from('ab'.repeat(20), 'hex');

describe('torrentEntryId', () => {
  it('gives the same info hash a different id for each passkey', () => {
    const first = torrentEntryId({ infoHash, trackers: ['https://t.example/announce?passkey=one'] });
    const second = torrentEntryId({ infoHash, trackers: ['https://t.example/announce?passkey=two'] });

    expect(first).toMatch(/^[0-9a-f]{40}$/);
    expect(second).not.toBe(first);
  });

  it('is stable for the same trackers in any order', () => {
    const trackers = ['udp://a.example:1337/announce', 'https://b.example/announce'];

    expect(torrentEntryId({ infoHash, trackers })).toBe(
      torrentEntryId({ infoHash, trackers: [...trackers].reverse() })
    );
  });

  it('never collides with the bare info hash so legacy state keys stay distinct', () => {
    const id = torrentEntryId({ infoHash, trackers: [] });

    expect(id).not.toBe(infoHash.toString('hex'));
    expect(torrentEntryId({ infoHash: Buffer.alloc(20), trackers: [] })).not.toBe(id);
  });
});
