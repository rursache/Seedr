import { describe, it, expect } from 'vitest';
import { checkTorrentEligible, checkRatioTarget, isRotationEligible } from '@src/engine/eligibility.js';
import type { AppConfig } from '@src/types/index.js';
import { makeConfig as makeBaseConfig, makeTorrent } from '@tests/helpers/fixtures.js';

const BASE_CONFIG: Partial<AppConfig> = { port: 0, seedRotationInterval: -1, minLeechers: 0, minSeeders: 0 };
const makeConfig = (overrides: Partial<AppConfig> = {}) => makeBaseConfig({ ...BASE_CONFIG, ...overrides });

describe('checkTorrentEligible', () => {
  it('should return true for a normal eligible torrent', () => {
    const config = makeConfig();
    const torrent = makeTorrent({ seeders: 10, leechers: 5 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('should return false for a completed torrent', () => {
    const config = makeConfig();
    const torrent = makeTorrent({ completed: true, seeders: 10, leechers: 5 });
    expect(checkTorrentEligible(config, torrent)).toBe(false);
  });

  it('should return false when skipIfNoPeers=true and no peers at all', () => {
    const config = makeConfig({ skipIfNoPeers: true });
    const torrent = makeTorrent({ seeders: 0, leechers: 0 });
    expect(checkTorrentEligible(config, torrent)).toBe(false);
  });

  it('should return true when skipIfNoPeers=true but peers exist', () => {
    const config = makeConfig({ skipIfNoPeers: true });
    const torrent = makeTorrent({ seeders: 1, leechers: 0 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('should return true when skipIfNoPeers=false and no peers', () => {
    const config = makeConfig({ skipIfNoPeers: false });
    const torrent = makeTorrent({ seeders: 0, leechers: 0 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('should return false when keepTorrentWithZeroLeechers=false and 0 leechers', () => {
    const config = makeConfig({ keepTorrentWithZeroLeechers: false });
    const torrent = makeTorrent({ seeders: 10, leechers: 0 });
    expect(checkTorrentEligible(config, torrent)).toBe(false);
  });

  it('should return true when keepTorrentWithZeroLeechers=true and 0 leechers', () => {
    const config = makeConfig({ keepTorrentWithZeroLeechers: true });
    const torrent = makeTorrent({ seeders: 10, leechers: 0 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('should return false when leechers below minLeechers', () => {
    const config = makeConfig({ minLeechers: 3 });
    const torrent = makeTorrent({ seeders: 10, leechers: 2 });
    expect(checkTorrentEligible(config, torrent)).toBe(false);
  });

  it('should return true when leechers equal to minLeechers', () => {
    const config = makeConfig({ minLeechers: 3 });
    const torrent = makeTorrent({ seeders: 10, leechers: 3 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('should return true when leechers above minLeechers', () => {
    const config = makeConfig({ minLeechers: 3 });
    const torrent = makeTorrent({ seeders: 10, leechers: 10 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('should return false when seeders below minSeeders', () => {
    const config = makeConfig({ minSeeders: 5 });
    const torrent = makeTorrent({ seeders: 3, leechers: 10 });
    expect(checkTorrentEligible(config, torrent)).toBe(false);
  });

  it('should return true when seeders equal to minSeeders', () => {
    const config = makeConfig({ minSeeders: 5 });
    const torrent = makeTorrent({ seeders: 5, leechers: 10 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('should return true when seeders above minSeeders', () => {
    const config = makeConfig({ minSeeders: 5 });
    const torrent = makeTorrent({ seeders: 20, leechers: 10 });
    expect(checkTorrentEligible(config, torrent)).toBe(true);
  });

  it('completed takes priority over other conditions', () => {
    const config = makeConfig({ skipIfNoPeers: false, keepTorrentWithZeroLeechers: true, minLeechers: 0 });
    const torrent = makeTorrent({ completed: true, seeders: 10, leechers: 20 });
    expect(checkTorrentEligible(config, torrent)).toBe(false);
  });

  it('should handle combined restrictive conditions', () => {
    const config = makeConfig({ skipIfNoPeers: true, keepTorrentWithZeroLeechers: false, minLeechers: 5 });

    expect(checkTorrentEligible(config, makeTorrent({ seeders: 0, leechers: 0 }))).toBe(false);

    expect(checkTorrentEligible(config, makeTorrent({ seeders: 5, leechers: 0 }))).toBe(false);

    expect(checkTorrentEligible(config, makeTorrent({ seeders: 5, leechers: 3 }))).toBe(false);

    expect(checkTorrentEligible(config, makeTorrent({ seeders: 5, leechers: 10 }))).toBe(true);
  });
});

describe('checkRatioTarget', () => {
  it('should return false when target is -1 (unlimited)', () => {
    const config = makeConfig({ minRatioTarget: -1, maxRatioTarget: -1 });
    const torrent = makeTorrent();
    torrent.seedState.uploaded = 999999999;
    expect(checkRatioTarget(config, torrent)).toBe(false);
  });

  it('should return false when target is 0', () => {
    const config = makeConfig({ minRatioTarget: 0, maxRatioTarget: 0 });
    const torrent = makeTorrent();
    torrent.seedState.uploaded = 999999999;
    expect(checkRatioTarget(config, torrent)).toBe(false);
  });

  it('should return false when totalSize is 0', () => {
    const config = makeConfig({ minRatioTarget: 1.0, maxRatioTarget: 1.0 });
    const torrent = makeTorrent();
    torrent.meta.totalSize = 0;
    torrent.seedState.uploaded = 999999999;
    expect(checkRatioTarget(config, torrent)).toBe(false);
  });

  it('should return false when ratio is below target', () => {
    const config = makeConfig({ minRatioTarget: 2.0, maxRatioTarget: 2.0 });
    const torrent = makeTorrent();
    torrent.meta.totalSize = 1000;
    torrent.seedState.uploaded = 1500;
    expect(checkRatioTarget(config, torrent)).toBe(false);
  });

  it('should return true when ratio equals target exactly', () => {
    const config = makeConfig({ minRatioTarget: 2.0, maxRatioTarget: 2.0 });
    const torrent = makeTorrent();
    torrent.meta.totalSize = 1000;
    torrent.seedState.uploaded = 2000;
    expect(checkRatioTarget(config, torrent)).toBe(true);
  });

  it('should return true when ratio exceeds target', () => {
    const config = makeConfig({ minRatioTarget: 1.5, maxRatioTarget: 1.5 });
    const torrent = makeTorrent();
    torrent.meta.totalSize = 1000;
    torrent.seedState.uploaded = 2000;
    expect(checkRatioTarget(config, torrent)).toBe(true);
  });

  it('should return false when nothing uploaded yet', () => {
    const config = makeConfig({ minRatioTarget: 1.0, maxRatioTarget: 1.0 });
    const torrent = makeTorrent();
    torrent.meta.totalSize = 1000;
    torrent.seedState.uploaded = 0;
    expect(checkRatioTarget(config, torrent)).toBe(false);
  });

  it('should handle fractional ratio targets', () => {
    const config = makeConfig({ minRatioTarget: 0.5, maxRatioTarget: 0.5 });
    const torrent = makeTorrent();
    torrent.meta.totalSize = 1000;

    torrent.seedState.uploaded = 400;
    expect(checkRatioTarget(config, torrent)).toBe(false);

    torrent.seedState.uploaded = 500;
    expect(checkRatioTarget(config, torrent)).toBe(true);

    torrent.seedState.uploaded = 600;
    expect(checkRatioTarget(config, torrent)).toBe(true);
  });
});

describe('isRotationEligible', () => {
  it('should return false for completed torrents', () => {
    const config = makeConfig();
    const torrent = makeTorrent({ completed: true, seeders: 10, leechers: 5 });
    expect(isRotationEligible(config, torrent)).toBe(false);
  });

  it('should return true for queued torrents with zero peers (never announced)', () => {
    const config = makeConfig({ skipIfNoPeers: true, minLeechers: 5, minSeeders: 5 });
    const torrent = makeTorrent({ seeders: 0, leechers: 0 });
    expect(isRotationEligible(config, torrent)).toBe(true);
  });

  it('should return true for eligible torrents with peers', () => {
    const config = makeConfig({ minLeechers: 1, minSeeders: 1 });
    const torrent = makeTorrent({ seeders: 10, leechers: 5 });
    expect(isRotationEligible(config, torrent)).toBe(true);
  });

  it('should return false when skipIfNoPeers=true and torrent had peers but now has none', () => {
    const config = makeConfig({ skipIfNoPeers: true });
    const torrent = makeTorrent({ seeders: 1, leechers: 0 });
    expect(isRotationEligible(config, torrent)).toBe(true);
  });

  it('should return false when keepTorrentWithZeroLeechers=false and leechers=0 (with seeders)', () => {
    const config = makeConfig({ keepTorrentWithZeroLeechers: false });
    const torrent = makeTorrent({ seeders: 5, leechers: 0 });
    expect(isRotationEligible(config, torrent)).toBe(false);
  });

  it('should return false when leechers below minLeechers', () => {
    const config = makeConfig({ minLeechers: 5 });
    const torrent = makeTorrent({ seeders: 10, leechers: 3 });
    expect(isRotationEligible(config, torrent)).toBe(false);
  });

  it('should return false when seeders below minSeeders', () => {
    const config = makeConfig({ minSeeders: 5 });
    const torrent = makeTorrent({ seeders: 2, leechers: 10 });
    expect(isRotationEligible(config, torrent)).toBe(false);
  });

  it('should return true when all peer thresholds are met', () => {
    const config = makeConfig({ minLeechers: 3, minSeeders: 3, skipIfNoPeers: true, keepTorrentWithZeroLeechers: false });
    const torrent = makeTorrent({ seeders: 5, leechers: 5 });
    expect(isRotationEligible(config, torrent)).toBe(true);
  });

  it('should handle combined restrictive conditions', () => {
    const config = makeConfig({ skipIfNoPeers: true, keepTorrentWithZeroLeechers: false, minLeechers: 5, minSeeders: 3 });

    expect(isRotationEligible(config, makeTorrent({ seeders: 5, leechers: 0 }))).toBe(false);

    expect(isRotationEligible(config, makeTorrent({ seeders: 5, leechers: 3 }))).toBe(false);

    expect(isRotationEligible(config, makeTorrent({ seeders: 2, leechers: 10 }))).toBe(false);

    expect(isRotationEligible(config, makeTorrent({ seeders: 5, leechers: 10 }))).toBe(true);

    expect(isRotationEligible(config, makeTorrent({ completed: true, seeders: 10, leechers: 10 }))).toBe(false);

    expect(isRotationEligible(config, makeTorrent({ seeders: 0, leechers: 0 }))).toBe(true);
  });
});

describe('checkRatioTarget with a range', () => {
  function torrentAtRatio(ratio: number, ratioRoll: number) {
    const torrent = makeTorrent();
    torrent.meta.totalSize = 1000;
    torrent.seedState.uploaded = ratio * 1000;
    torrent.seedState.ratioRoll = ratioRoll;
    return torrent;
  }

  const config = makeConfig({ minRatioTarget: 1, maxRatioTarget: 3 });

  it('places each torrent goal inside the range according to its roll', () => {
    expect(checkRatioTarget(config, torrentAtRatio(1, 0))).toBe(true);
    expect(checkRatioTarget(config, torrentAtRatio(1.9, 0.5))).toBe(false);
    expect(checkRatioTarget(config, torrentAtRatio(2, 0.5))).toBe(true);
    expect(checkRatioTarget(config, torrentAtRatio(2.9, 1))).toBe(false);
    expect(checkRatioTarget(config, torrentAtRatio(3, 1))).toBe(true);
  });

  it('uses a per torrent override instead of the range', () => {
    const overridden = torrentAtRatio(1.5, 0);
    overridden.seedState.ratioTargetOverride = 2;
    expect(checkRatioTarget(config, overridden)).toBe(false);

    overridden.seedState.ratioTargetOverride = -1;
    overridden.seedState.uploaded = 99_000;
    expect(checkRatioTarget(config, overridden)).toBe(false);

    const unlimitedRange = makeConfig({ minRatioTarget: -1, maxRatioTarget: -1 });
    overridden.seedState.ratioTargetOverride = 1;
    expect(checkRatioTarget(unlimitedRange, overridden)).toBe(true);
  });

  it('gives torrents at the same ratio different outcomes when their rolls differ', () => {
    expect(checkRatioTarget(config, torrentAtRatio(1.5, 0.2))).toBe(true);
    expect(checkRatioTarget(config, torrentAtRatio(1.5, 0.8))).toBe(false);
  });
});
