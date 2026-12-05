export type KeyAlgorithmType =
  | 'HASH'
  | 'HASH_NO_LEADING_ZERO'
  | 'DIGIT_RANGE_TRANSFORMED_TO_HEX_WITHOUT_LEADING_ZEROES';

export type PeerIdAlgorithmType = 'REGEX' | 'RANDOM_POOL_WITH_CHECKSUM';

export type RefreshOn =
  | 'NEVER'
  | 'ALWAYS'
  | 'TIMED'
  | 'TORRENT_PERSISTENT'
  | 'TORRENT_VOLATILE'
  | 'TIMED_OR_AFTER_STARTED_ANNOUNCE';

export interface HashAlgorithm {
  type: 'HASH' | 'HASH_NO_LEADING_ZERO';
  length: number;
}

export interface DigitRangeAlgorithm {
  type: 'DIGIT_RANGE_TRANSFORMED_TO_HEX_WITHOUT_LEADING_ZEROES';
  inclusiveLowerBound: number;
  inclusiveUpperBound: number;
}

export type KeyAlgorithm = HashAlgorithm | DigitRangeAlgorithm;

export interface RegexPeerIdAlgorithm {
  type: 'REGEX';
  pattern: string;
}

export interface RandomPoolWithChecksumAlgorithm {
  type: 'RANDOM_POOL_WITH_CHECKSUM';
  prefix: string;
  charactersPool: string;
  base: number;
}

export type PeerIdAlgorithm = RegexPeerIdAlgorithm | RandomPoolWithChecksumAlgorithm;

export interface KeyGenerator {
  algorithm: KeyAlgorithm;
  refreshOn: RefreshOn;
  refreshEvery?: number;
  keyCase: 'upper' | 'lower';
}

export interface PeerIdGenerator {
  algorithm: PeerIdAlgorithm;
  refreshOn: RefreshOn;
  shouldUrlEncode: boolean;
}

export interface UrlEncoderConfig {
  encodingExclusionPattern: string;
  encodedHexCase: 'upper' | 'lower';
}

export interface RequestHeader {
  name: string;
  value: string;
}

export interface ClientProfile {
  keyGenerator: KeyGenerator;
  peerIdGenerator: PeerIdGenerator;
  urlEncoder: UrlEncoderConfig;
  query: string;
  numwant: number;
  numwantOnStop: number;
  requestHeaders: RequestHeader[];
  announceLocalAddresses?: boolean;
}

export interface EmulatorState {
  peerId: Buffer;
  key: string;
  announceCount: number;
  startedAnnouncesSent: number;
  lastKeyRefresh: number;
}
