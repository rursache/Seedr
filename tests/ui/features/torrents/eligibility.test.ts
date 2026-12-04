import { describe, expect, it } from 'vitest';
import { hasStatus, isEligible, type EligibilityRules } from '@ui/features/torrents/eligibility';

const rules: EligibilityRules = {
  skipIfNoPeers: false,
  keepTorrentWithZeroLeechers: true,
  minLeechers: 0,
  minSeeders: 0,
};

const peers = (seeders: number, leechers: number, completed = false) => ({ seeders, leechers, completed });

describe('isEligible', () => {
  it('assumes eligible before config has loaded', () => {
    expect(isEligible(peers(0, 0), null)).toBe(true);
    expect(isEligible(peers(0, 0, true), undefined)).toBe(true);
  });

  it('never seeds a completed torrent', () => {
    expect(isEligible(peers(5, 5, true), rules)).toBe(false);
  });

  it('skips a swarm with no peers only when asked to', () => {
    expect(isEligible(peers(0, 0), rules)).toBe(true);
    expect(isEligible(peers(0, 0), { ...rules, skipIfNoPeers: true })).toBe(false);
    expect(isEligible(peers(1, 0), { ...rules, skipIfNoPeers: true })).toBe(true);
  });

  it('drops zero leecher swarms unless they are kept', () => {
    expect(isEligible(peers(3, 0), { ...rules, keepTorrentWithZeroLeechers: false })).toBe(false);
    expect(isEligible(peers(3, 1), { ...rules, keepTorrentWithZeroLeechers: false })).toBe(true);
  });

  it('enforces the minimum leecher and seeder counts inclusively', () => {
    const strict = { ...rules, minLeechers: 2, minSeeders: 3 };
    expect(isEligible(peers(3, 2), strict)).toBe(true);
    expect(isEligible(peers(3, 1), strict)).toBe(false);
    expect(isEligible(peers(2, 2), strict)).toBe(false);
  });
});

describe('hasStatus', () => {
  const t = (seeding: boolean, completed = false, consecutiveFailures = 0, goalReached = completed) => ({
    seeding,
    completed,
    consecutiveFailures,
    goalReached,
  });

  it('splits seeding torrents into seeding and waiting by eligibility', () => {
    expect(hasStatus(t(true), 'seeding', true)).toBe(true);
    expect(hasStatus(t(true), 'waiting', true)).toBe(false);
    expect(hasStatus(t(true), 'seeding', false)).toBe(false);
    expect(hasStatus(t(true), 'waiting', false)).toBe(true);
  });

  it('does not count a completed torrent as waiting', () => {
    expect(hasStatus(t(true, true), 'waiting', false)).toBe(false);
    expect(hasStatus(t(true, true), 'completed', false)).toBe(true);
  });

  it('counts a torrent that met its ratio but still owes seed time as seeding, not completed', () => {
    const ratioMet = t(true, true, 0, false);
    expect(hasStatus(ratioMet, 'seeding', false)).toBe(true);
    expect(hasStatus(ratioMet, 'completed', false)).toBe(false);
  });

  it('reports failures as errors only while the torrent is not seeding', () => {
    expect(hasStatus(t(false, false, 2), 'error', false)).toBe(true);
    expect(hasStatus(t(true, false, 2), 'error', true)).toBe(false);
    expect(hasStatus(t(false), 'error', false)).toBe(false);
  });
});
