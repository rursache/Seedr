import type { AnnounceEvent, ClientProfile, EmulatorState } from '../types/index.js';
import { generateKey, generatePeerId } from './generators.js';
import { shouldRefreshKey, shouldRefreshPeerId } from './refresh-policy.js';

export function createEmulatorState(profile: ClientProfile): EmulatorState {
  return {
    peerId: generatePeerId(profile.peerIdGenerator),
    key: generateKey(profile.keyGenerator),
    announceCount: 0,
    startedAnnouncesSent: 0,
    lastKeyRefresh: Date.now(),
  };
}

export function refreshIdentity(profile: ClientProfile, state: EmulatorState, event: AnnounceEvent): void {
  if (shouldRefreshKey(profile.keyGenerator, state, event)) {
    state.key = generateKey(profile.keyGenerator);
  }
  if (shouldRefreshPeerId(profile.peerIdGenerator, state, event)) {
    state.peerId = generatePeerId(profile.peerIdGenerator);
  }
}

export function numwantFor(profile: ClientProfile, event: AnnounceEvent): number {
  return event === 'stopped' ? profile.numwantOnStop : profile.numwant;
}
