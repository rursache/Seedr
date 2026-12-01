import { describe, expect, it } from 'vitest';
import { canShowIpv6, externalAddress, shownFamily } from '@ui/features/status/external-ip';
import { NO_VALUE } from '@ui/utils/format';
import type { SeedrState } from '@ui/types';

function status(overrides: Partial<SeedrState> = {}): SeedrState {
  return {
    running: true,
    externalIp: '203.0.113.42',
    externalIpv6: '2001:db8::42',
    port: 51413,
    client: 'qbittorrent-5.2.4.client',
    globalUploadRate: 0,
    actualUploadRate: 0,
    torrents: [],
    uptime: 0,
    portCheck: { checking: false, result: null, error: null },
    ...overrides,
  };
}

describe('external address', () => {
  it('shows IPv4 by default even when IPv6 is known', () => {
    expect(externalAddress(status(), 'ipv4')).toBe('203.0.113.42');
  });

  it('shows IPv6 when chosen and available', () => {
    expect(shownFamily(status(), 'ipv6')).toBe('ipv6');
    expect(externalAddress(status(), 'ipv6')).toBe('2001:db8::42');
  });

  it('falls back to IPv4 when IPv6 was chosen but is not resolved', () => {
    const noV6 = status({ externalIpv6: null });
    expect(canShowIpv6(noV6)).toBe(false);
    expect(shownFamily(noV6, 'ipv6')).toBe('ipv4');
    expect(externalAddress(noV6, 'ipv6')).toBe('203.0.113.42');
  });

  it('says it is still resolving before IPv4 is known', () => {
    expect(externalAddress(status({ externalIp: null, externalIpv6: null }), 'ipv4')).toBe('Resolving...');
  });

  it('shows no address and no toggle while the engine is stopped', () => {
    const stopped = status({ running: false });
    expect(canShowIpv6(stopped)).toBe(false);
    expect(externalAddress(stopped, 'ipv6')).toBe(NO_VALUE);
    expect(externalAddress(null, 'ipv4')).toBe(NO_VALUE);
  });
});
