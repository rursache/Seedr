import { readFileSync } from 'node:fs';
import { BlockList, isIP } from 'node:net';
import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';

export interface LocalAddresses {
  ipv4: string[];
  ipv6: string[];
}

type InterfaceMap = NodeJS.Dict<NetworkInterfaceInfo[]>;

const LINUX_IPV6_ADDRESSES = '/proc/net/if_inet6';
const DADFAILED = 0x08;
const DEPRECATED = 0x20;
const TENTATIVE = 0x40;
const NOT_PREFERRED = DADFAILED | DEPRECATED | TENTATIVE;

const NOT_ANNOUNCED = new BlockList();
NOT_ANNOUNCED.addAddress('0.0.0.0', 'ipv4');
NOT_ANNOUNCED.addSubnet('10.0.0.0', 8, 'ipv4');
NOT_ANNOUNCED.addSubnet('172.16.0.0', 12, 'ipv4');
NOT_ANNOUNCED.addSubnet('192.168.0.0', 16, 'ipv4');
NOT_ANNOUNCED.addSubnet('169.254.0.0', 16, 'ipv4');
NOT_ANNOUNCED.addSubnet('127.0.0.0', 8, 'ipv4');
NOT_ANNOUNCED.addSubnet('100.64.0.0', 10, 'ipv4');
NOT_ANNOUNCED.addAddress('::', 'ipv6');
NOT_ANNOUNCED.addAddress('::1', 'ipv6');
NOT_ANNOUNCED.addSubnet('fe80::', 10, 'ipv6');
NOT_ANNOUNCED.addSubnet('fec0::', 10, 'ipv6');
NOT_ANNOUNCED.addSubnet('fc00::', 7, 'ipv6');

export function isAnnouncedAddress(address: string, family: 'ipv4' | 'ipv6'): boolean {
  if (isIP(address) !== (family === 'ipv4' ? 4 : 6)) return false;
  return !NOT_ANNOUNCED.check(address, family);
}

export function announcedLocalAddresses(
  interfaces: InterfaceMap = networkInterfaces(),
  unpreferredIpv6: ReadonlySet<string> = readUnpreferredIpv6()
): LocalAddresses {
  const found: LocalAddresses = { ipv4: [], ipv6: [] };
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.internal) continue;
      const family = familyOf(entry);
      if (!family || !isAnnouncedAddress(entry.address, family)) continue;
      if (family === 'ipv6' && unpreferredIpv6.has(expandIpv6(entry.address))) continue;
      const list = found[family];
      if (!list.includes(entry.address)) list.push(entry.address);
    }
  }
  return found;
}

export function parseUnpreferredIpv6(procContents: string): Set<string> {
  const unpreferred = new Set<string>();
  for (const line of procContents.split('\n')) {
    const [address, , , , flags] = line.trim().split(/\s+/);
    if (!address || !flags || !/^[0-9a-f]{32}$/i.test(address)) continue;
    if (Number.parseInt(flags, 16) & NOT_PREFERRED) unpreferred.add(address.toLowerCase());
  }
  return unpreferred;
}

export function expandIpv6(address: string): string {
  const [head = '', tail] = address.toLowerCase().split('::');
  const headGroups = head ? head.split(':') : [];
  const tailGroups = tail ? tail.split(':') : [];
  const missing = tail === undefined ? 0 : 8 - headGroups.length - tailGroups.length;
  return [...headGroups, ...Array<string>(missing).fill('0'), ...tailGroups].map((g) => g.padStart(4, '0')).join('');
}

function readUnpreferredIpv6(): Set<string> {
  try {
    return parseUnpreferredIpv6(readFileSync(LINUX_IPV6_ADDRESSES, 'utf-8'));
  } catch {
    return new Set();
  }
}

function familyOf(entry: NetworkInterfaceInfo): 'ipv4' | 'ipv6' | null {
  const family = String(entry.family);
  if (family === 'IPv4' || family === '4') return 'ipv4';
  if (family === 'IPv6' || family === '6') return 'ipv6';
  return null;
}
