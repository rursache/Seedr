import type { ClientProfile, AnnounceEvent, RequestHeader } from '../types/index.js';
import type { LocalAddresses } from '../network/local-addresses.js';
import { urlEncode, urlEncodeString } from './url-encoder.js';
import { numwantFor } from './identity.js';

export interface QueryParams {
  infoHash: Buffer;
  peerId: Buffer;
  port: number;
  uploaded: number;
  downloaded: number;
  left: number;
  event: AnnounceEvent;
  numwant: number;
  key: string;
  ip?: string;
  ipv6?: string;
  localAddresses?: LocalAddresses;
}

export function buildAnnounceQuery(
  profile: ClientProfile,
  params: QueryParams,
  event: AnnounceEvent
): string {
  const encodedInfoHash = urlEncode(params.infoHash, profile.urlEncoder);

  let encodedPeerId: string;
  if (profile.peerIdGenerator.shouldUrlEncode) {
    encodedPeerId = urlEncodeString(String.fromCharCode(...params.peerId), profile.urlEncoder);
  } else {
    encodedPeerId = urlEncode(params.peerId, profile.urlEncoder);
  }

  const numwant = numwantFor(profile, event);

  let query = profile.query
    .replace('{infohash}', encodedInfoHash)
    .replace('{peerid}', encodedPeerId)
    .replace('{port}', String(params.port))
    .replace('{uploaded}', String(params.uploaded))
    .replace('{downloaded}', String(params.downloaded))
    .replace('{left}', String(params.left))
    .replace('{event}', event)
    .replace('{numwant}', String(numwant))
    .replace('{key}', params.key);

  if (params.ip) {
    query = query.replace('{ip}', params.ip);
  } else {
    query = query.replace(/&ip=\{ip\}/, '').replace(/ip=\{ip\}&?/, '');
  }

  if (params.ipv6) {
    query = query.replace('{ipv6}', encodeURIComponent(params.ipv6));
  } else {
    query = query.replace(/&ipv6=\{ipv6\}/, '').replace(/ipv6=\{ipv6\}&?/, '');
  }

  if (event === '') {
    query = query.replace(/&event=(?:&|$)/, '&').replace(/event=&?/, '');
  }

  query = query.replace(/&&+/g, '&').replace(/&$/, '').replace(/\?&/, '?');

  return query + localAddressParams(profile, params.localAddresses);
}

function localAddressParams(profile: ClientProfile, addresses: LocalAddresses | undefined): string {
  if (!profile.announceLocalAddresses || !addresses) return '';
  const encode = (address: string) => urlEncodeString(address, profile.urlEncoder);
  return [
    ...addresses.ipv4.map((address) => `&ipv4=${encode(address)}`),
    ...addresses.ipv6.map((address) => `&ipv6=${encode(address)}`),
  ].join('');
}

export function getRequestHeaders(profile: ClientProfile): RequestHeader[] {
  return profile.requestHeaders;
}
