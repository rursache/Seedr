import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildStatus, buildTorrentList } from '@src/engine/status-view.js';
import type { PortCheckStatus } from '@src/types/index.js';
import { makeManagedTorrent } from '@tests/helpers/fixtures.js';
import { createTestManager } from '@tests/helpers/seed-manager.js';

const PORT_CHECK: PortCheckStatus = { checking: false, result: null, error: null };

function setup(running: boolean) {
  const ctx = createTestManager({ client: 'qbittorrent-5.1.4.client' }, { port: 51413 });
  ctx.running = running;
  ctx.connection.externalIp = '203.0.113.7';
  const torrent = makeManagedTorrent('a', {
    peerId: Buffer.from('-qB5140-aabbccddeeff'),
    seedState: { ...makeManagedTorrent('a').seedState, uploaded: 10_000 },
  });
  torrent.meta.filePath = '/data/torrents/Some Release.torrent';
  const hash = torrent.seedState.infoHash;
  ctx.torrents.set(hash, torrent);
  ctx.bandwidth.getAccumulated = vi.fn((h: string) => (h === hash ? 2_500 : 0));
  ctx.bandwidth.getActualTorrentRate = vi.fn((h: string) => (h === hash ? 64 : 0));
  ctx.bandwidth.getGlobalRate = vi.fn(() => 300);
  ctx.bandwidth.getActualRate = vi.fn(() => 64);
  return { ctx, torrent, hash };
}

describe('buildStatus', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('serializes binary identifiers to hex and adds unreported upload on top of the tracker total', () => {
    const { ctx, torrent, hash } = setup(true);

    const status = buildStatus(ctx, { startTime: Date.now(), portCheck: PORT_CHECK });
    const view = status.torrents[0]!;

    expect(view.meta.infoHash).toBe(hash);
    expect(view.peerId).toBe(Buffer.from('-qB5140-aabbccddeeff').toString('hex'));
    expect(view.seedState.uploaded).toBe(12_500);
    expect(view.reportedUploaded).toBe(10_000);
    expect(view.uploadRate).toBe(64);
    expect(torrent.seedState.uploaded).toBe(10_000);
  });

  it('reports engine level fields and uptime only while running', () => {
    vi.useFakeTimers();
    vi.setSystemTime(100_000);
    const running = setup(true).ctx;
    const stopped = setup(false).ctx;

    const live = buildStatus(running, { startTime: 40_000, portCheck: PORT_CHECK });
    const idle = buildStatus(stopped, { startTime: 40_000, portCheck: PORT_CHECK });

    expect(live).toMatchObject({
      running: true,
      externalIp: '203.0.113.7',
      port: 51413,
      client: 'qbittorrent-5.1.4.client',
      globalUploadRate: 300,
      actualUploadRate: 64,
      uptime: 60_000,
      portCheck: PORT_CHECK,
    });
    expect(idle.running).toBe(false);
    expect(idle.uptime).toBe(0);
  });
});

describe('buildTorrentList', () => {
  it('includes unreported upload while running and exposes the file basename', () => {
    const { ctx, hash } = setup(true);

    const [item] = buildTorrentList(ctx);

    expect(item).toMatchObject({
      infoHash: hash,
      name: 'torrent-a',
      fileName: 'Some Release.torrent',
      uploaded: 12_500,
      reportedUploaded: 10_000,
      uploadRate: 64,
      addedIndex: 0,
    });
  });

  it('reports only the tracker total and no rate while stopped', () => {
    const { ctx } = setup(false);

    const [item] = buildTorrentList(ctx);

    expect(item!.uploaded).toBe(10_000);
    expect(item!.reportedUploaded).toBe(10_000);
    expect(item!.uploadRate).toBe(0);
    expect(ctx.bandwidth.getAccumulated).not.toHaveBeenCalled();
  });

  it('numbers torrents in insertion order', () => {
    const { ctx } = setup(true);
    const second = makeManagedTorrent('b');
    ctx.torrents.set(second.seedState.infoHash, second);

    expect(buildTorrentList(ctx).map((item) => [item.name, item.addedIndex])).toEqual([
      ['torrent-a', 0],
      ['torrent-b', 1],
    ]);
  });
});

describe('ratio goal in the status payloads', () => {
  it('exposes the goal picked from the range and whether it was overridden', () => {
    const { ctx, torrent } = setup(true);
    ctx.config = { ...ctx.config, minRatioTarget: 1, maxRatioTarget: 3 };
    torrent.seedState.ratioRoll = 0.25;

    expect(buildTorrentList(ctx)[0]).toMatchObject({ ratioTarget: 1.5, ratioTargetOverridden: false });

    torrent.seedState.ratioTargetOverride = -1;
    expect(buildTorrentList(ctx)[0]).toMatchObject({ ratioTarget: null, ratioTargetOverridden: true });
    const view = buildStatus(ctx, { startTime: Date.now(), portCheck: PORT_CHECK }).torrents[0]!;
    expect(view).toMatchObject({ ratioTarget: null, ratioTargetOverridden: true });
  });
});


describe('goal state in the status payloads', () => {
  it('separates ratio met from goal reached and shows when a finished torrent will be deleted', () => {
    const { ctx, torrent } = setup(true);
    ctx.config = { ...ctx.config, minSeedTime: 31, maxSeedTime: 31, deleteCompletedAfterDays: 2 };
    torrent.completed = true;
    torrent.seedState.seedTime = 8 * 60 * 60 * 1000;

    expect(buildTorrentList(ctx)[0]).toMatchObject({ goalReached: false, deletesAt: null });

    torrent.seedState.seedTime = 31 * 60 * 60 * 1000;
    torrent.seedState.goalReachedAt = 1000;
    expect(buildTorrentList(ctx)[0]).toMatchObject({ goalReached: true, deletesAt: 1000 + 2 * 86_400_000 });
  });
});
