import { describe, it, expect } from 'vitest';
import { parseCompactPeers, parseDictPeers } from '@src/tracker/peers.js';

function compact(...peers: Array<[string, number]>): Buffer {
  return Buffer.concat(
    peers.map(([ip, port]) => {
      const buf = Buffer.alloc(6);
      ip.split('.').forEach((octet, i) => (buf[i] = Number(octet)));
      buf.writeUInt16BE(port, 4);
      return buf;
    })
  );
}

describe('parseCompactPeers', () => {
  it('decodes 6-byte IPv4 and port entries', () => {
    expect(parseCompactPeers(compact(['192.168.1.1', 6881], ['10.0.0.1', 51413]))).toEqual([
      { ip: '192.168.1.1', port: 6881 },
      { ip: '10.0.0.1', port: 51413 },
    ]);
  });

  it('returns nothing for an empty buffer', () => {
    expect(parseCompactPeers(Buffer.alloc(0))).toEqual([]);
  });

  it('ignores a trailing partial entry', () => {
    const data = Buffer.concat([compact(['1.2.3.4', 1234]), Buffer.from([9, 9])]);
    expect(parseCompactPeers(data)).toEqual([{ ip: '1.2.3.4', port: 1234 }]);
  });

  it('starts reading at the given offset', () => {
    const data = Buffer.concat([Buffer.alloc(20, 0xff), compact(['8.8.8.8', 443])]);
    expect(parseCompactPeers(data, 20)).toEqual([{ ip: '8.8.8.8', port: 443 }]);
  });
});

describe('parseDictPeers', () => {
  it('decodes byte-string IPs from the non-compact format', () => {
    expect(parseDictPeers([{ ip: Buffer.from('203.0.113.5'), port: 6881 }])).toEqual([
      { ip: '203.0.113.5', port: 6881 },
    ]);
  });
});
