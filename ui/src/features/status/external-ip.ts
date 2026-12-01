import type { SeedrState } from '@/types';
import { NO_VALUE } from '@/utils/format';

export type IpFamily = 'ipv4' | 'ipv6';

export const IP_FAMILY_LABEL: Record<IpFamily, string> = { ipv4: 'IPv4', ipv6: 'IPv6' };

export function canShowIpv6(status: SeedrState | null): boolean {
  return !!status?.running && !!status.externalIpv6;
}

export function shownFamily(status: SeedrState | null, preferred: IpFamily): IpFamily {
  return preferred === 'ipv6' && canShowIpv6(status) ? 'ipv6' : 'ipv4';
}

export function externalAddress(status: SeedrState | null, preferred: IpFamily): string {
  if (!status?.running) return NO_VALUE;
  if (shownFamily(status, preferred) === 'ipv6') return status.externalIpv6!;
  return status.externalIp || 'Resolving...';
}
