import { describe, expect, it } from 'vitest';
import type { NetworkInterfaceInfo } from 'node:os';
import {
  announcedLocalAddresses,
  expandIpv6,
  isAnnouncedAddress,
  parseUnpreferredIpv6,
} from '@src/network/local-addresses.js';

function entry(address: string, family: 'IPv4' | 'IPv6', internal = false): NetworkInterfaceInfo {
  return { address, family, internal, netmask: '', mac: '00:00:00:00:00:00', cidr: null, scopeid: 0 } as NetworkInterfaceInfo;
}

describe('isAnnouncedAddress', () => {
  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.1.10',
    '169.254.10.1',
    '127.0.0.1',
    '100.64.0.1',
    '100.127.255.254',
  ])('leaves out the IPv4 address %s like libtorrent', (address) => {
    expect(isAnnouncedAddress(address, 'ipv4')).toBe(false);
  });

  it.each(['203.0.113.7', '172.32.0.1', '100.128.0.1', '8.8.8.8'])('announces the IPv4 address %s', (address) => {
    expect(isAnnouncedAddress(address, 'ipv4')).toBe(true);
  });

  it.each(['::', '::1', 'fe80::1', 'fec0::1', 'fc00::1', 'fd12:3456::1'])(
    'leaves out the IPv6 address %s like libtorrent',
    (address) => {
      expect(isAnnouncedAddress(address, 'ipv6')).toBe(false);
    }
  );

  it.each(['2001:db8::1', '2a02:2f0e:1234::abcd'])('announces the IPv6 address %s', (address) => {
    expect(isAnnouncedAddress(address, 'ipv6')).toBe(true);
  });

  it('treats something that is not an address as not announced', () => {
    expect(isAnnouncedAddress('not-an-ip', 'ipv4')).toBe(false);
  });
});

describe('announcedLocalAddresses', () => {
  it('collects global addresses per family in interface order, once each', () => {
    const found = announcedLocalAddresses(
      {
      lo: [entry('127.0.0.1', 'IPv4', true), entry('::1', 'IPv6', true)],
      eth0: [
        entry('192.168.1.10', 'IPv4'),
        entry('2001:db8::10', 'IPv6'),
        entry('fe80::10', 'IPv6'),
        entry('2001:db8::abcd', 'IPv6'),
      ],
      eth1: [entry('203.0.113.7', 'IPv4'), entry('2001:db8::10', 'IPv6')],
      },
      new Set()
    );

    expect(found).toEqual({ ipv4: ['203.0.113.7'], ipv6: ['2001:db8::10', '2001:db8::abcd'] });
  });

  it('finds nothing on a Docker bridge network', () => {
    expect(
      announcedLocalAddresses({ lo: [entry('127.0.0.1', 'IPv4', true)], eth0: [entry('172.17.0.2', 'IPv4')] }, new Set())
    ).toEqual({ ipv4: [], ipv6: [] });
  });

  it('accepts the numeric family older Node versions report', () => {
    const numeric = { ...entry('203.0.113.7', 'IPv4'), family: 4 } as unknown as NetworkInterfaceInfo;

    expect(announcedLocalAddresses({ eth0: [numeric] }, new Set()).ipv4).toEqual(['203.0.113.7']);
  });
});

describe('preferred IPv6 addresses on Linux', () => {
  const PROC = [
    '20010db8000000000000000000000010 02 40 00 80     eth0',
    '20010db800000000a1b2c3d4e5f60001 02 40 00 01     eth0',
    '20010db800000000111122223333aaaa 02 40 00 21     eth0',
    '20010db800000000444455556666bbbb 02 40 00 40     eth0',
    '20010db800000000777788889999cccc 02 40 00 08     eth0',
    'fe800000000000000000000000000001 02 40 20 80     eth0',
    '',
  ].join('\n');

  it('marks deprecated, tentative and failed addresses as not preferred, like libtorrent', () => {
    expect(parseUnpreferredIpv6(PROC)).toEqual(
      new Set([
        '20010db800000000111122223333aaaa',
        '20010db800000000444455556666bbbb',
        '20010db800000000777788889999cccc',
      ])
    );
  });

  it('keeps the stable and the current temporary address and drops old temporary ones', () => {
    const found = announcedLocalAddresses(
      {
        eth0: [
          entry('2001:db8::10', 'IPv6'),
          entry('2001:db8::a1b2:c3d4:e5f6:1', 'IPv6'),
          entry('2001:db8::1111:2222:3333:aaaa', 'IPv6'),
          entry('2001:db8::4444:5555:6666:bbbb', 'IPv6'),
        ],
      },
      parseUnpreferredIpv6(PROC)
    );

    expect(found.ipv6).toEqual(['2001:db8::10', '2001:db8::a1b2:c3d4:e5f6:1']);
  });

  it('expands compressed addresses to the kernel notation', () => {
    expect(expandIpv6('2001:DB8::10')).toBe('20010db8000000000000000000000010');
    expect(expandIpv6('::1')).toBe('00000000000000000000000000000001');
    expect(expandIpv6('2001:db8:1:2:3:4:5:6')).toBe('20010db8000100020003000400050006');
  });
});
