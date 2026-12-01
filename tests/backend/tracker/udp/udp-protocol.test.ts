import { describe, it, expect } from 'vitest';
import {
  ACTION_ANNOUNCE,
  ACTION_CONNECT,
  buildAnnounceRequest,
  buildConnectRequest,
  getHostPort,
  parseAnnounceResponse,
} from '@src/tracker/udp/udp-protocol.js';

const CONNECT_MAGIC = BigInt('0x41727101980');

function announceResponse(interval: number, leechers: number, seeders: number, peers: Buffer = Buffer.alloc(0)) {
  const header = Buffer.alloc(20);
  header.writeUInt32BE(ACTION_ANNOUNCE, 0);
  header.writeUInt32BE(1, 4);
  header.writeUInt32BE(interval, 8);
  header.writeUInt32BE(leechers, 12);
  header.writeUInt32BE(seeders, 16);
  return Buffer.concat([header, peers]);
}

function errorResponse(message: string) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(3, 0);
  header.writeUInt32BE(1, 4);
  return Buffer.concat([header, Buffer.from(message)]);
}

describe('buildConnectRequest', () => {
  it('writes the BEP-15 magic, connect action and its transaction id', () => {
    const { buffer, transactionId } = buildConnectRequest();

    expect(buffer.length).toBe(16);
    expect(buffer.readBigInt64BE(0)).toBe(CONNECT_MAGIC);
    expect(buffer.readUInt32BE(8)).toBe(ACTION_CONNECT);
    expect(buffer.readUInt32BE(12)).toBe(transactionId);
  });
});

describe('buildAnnounceRequest', () => {
  const infoHash = Buffer.alloc(20, 0xaa);
  const peerId = Buffer.alloc(20, 0xbb);

  it('lays out every field at its BEP-15 offset', () => {
    const connectionId = BigInt('0x1234567890abcdef');
    const { buffer, transactionId } = buildAnnounceRequest(
      connectionId, infoHash, peerId, 50_000, 0, 200_000, 'started', 0xdeadbeef, 51234, 200
    );

    expect(buffer.length).toBe(98);
    expect(buffer.readBigInt64BE(0)).toBe(connectionId);
    expect(buffer.readUInt32BE(8)).toBe(ACTION_ANNOUNCE);
    expect(buffer.readUInt32BE(12)).toBe(transactionId);
    expect(buffer.subarray(16, 36)).toEqual(infoHash);
    expect(buffer.subarray(36, 56)).toEqual(peerId);
    expect(buffer.readBigInt64BE(56)).toBe(50_000n);
    expect(buffer.readBigInt64BE(64)).toBe(0n);
    expect(buffer.readBigInt64BE(72)).toBe(200_000n);
    expect(buffer.readUInt32BE(80)).toBe(2);
    expect(buffer.readUInt32BE(84)).toBe(0);
    expect(buffer.readUInt32BE(88)).toBe(0xdeadbeef);
    expect(buffer.readInt32BE(92)).toBe(200);
    expect(buffer.readUInt16BE(96)).toBe(51234);
  });

  it.each([
    ['', 0],
    ['completed', 1],
    ['started', 2],
    ['stopped', 3],
  ] as const)('encodes the %j event as %i', (event, code) => {
    const { buffer } = buildAnnounceRequest(1n, infoHash, peerId, 0, 0, 0, event, 0, 1, 0);
    expect(buffer.readUInt32BE(80)).toBe(code);
  });

  it('keeps uploaded totals above 4 GiB intact', () => {
    const uploaded = 5 * 1024 ** 3;
    const { buffer } = buildAnnounceRequest(1n, infoHash, peerId, 0, 0, uploaded, '', 0, 1, 0);
    expect(Number(buffer.readBigInt64BE(72))).toBe(uploaded);
  });
});

describe('parseAnnounceResponse', () => {
  it('reads interval, peer counts and compact peers', () => {
    const peers = Buffer.from([192, 168, 1, 1, 0x1a, 0xe1]);

    expect(parseAnnounceResponse(announceResponse(1800, 10, 50, peers))).toEqual({
      interval: 1800,
      leechers: 10,
      seeders: 50,
      peers: [{ ip: '192.168.1.1', port: 6881 }],
    });
  });

  it('turns an error action into a failure reason', () => {
    expect(parseAnnounceResponse(errorResponse('Connection refused')).failureReason).toBe('Connection refused');
  });

  it('accepts error responses shorter than an announce header', () => {
    expect(parseAnnounceResponse(errorResponse('bad')).failureReason).toBe('bad');
  });

  it('rejects truncated announce responses', () => {
    expect(() => parseAnnounceResponse(announceResponse(1800, 1, 1).subarray(0, 12))).toThrow('too short');
  });

  it('rejects unexpected actions', () => {
    const buf = announceResponse(1800, 1, 1);
    buf.writeUInt32BE(ACTION_CONNECT, 0);
    expect(() => parseAnnounceResponse(buf)).toThrow('Unexpected UDP action: 0');
  });
});

describe('getHostPort', () => {
  it('extracts the tracker host and port', () => {
    expect(getHostPort('udp://tracker.example.com:6969/announce')).toEqual({ host: 'tracker.example.com', port: 6969 });
  });
});
