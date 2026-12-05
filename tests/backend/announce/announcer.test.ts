import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  makeAnnounceResponse as successResponse,
  makeEmulatorState,
  makeMeta as baseMeta,
  makeProfile,
  makeSeedState,
} from '@tests/helpers/fixtures.js';

vi.mock('@src/tracker/tracker-client.js', () => ({
  announce: vi.fn(),
}));

vi.mock('@src/emulation/refresh-policy.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    shouldRefreshKey: vi.fn(() => false),
    shouldRefreshPeerId: vi.fn(() => false),
  };
});

vi.mock('@src/emulation/generators.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    generateKey: vi.fn(() => 'newkey'),
    generatePeerId: vi.fn(() => Buffer.from('newpeerid12345678901')),
  };
});

vi.mock('@src/network/local-addresses.js', () => ({
  announcedLocalAddresses: vi.fn(() => ({ ipv4: [], ipv6: ['2001:db8::10'] })),
}));

import { performAnnounce } from '@src/announce/announcer.js';
import { announce as mockAnnounce } from '@src/tracker/tracker-client.js';
import {
  shouldRefreshKey,
  shouldRefreshPeerId,
} from '@src/emulation/refresh-policy.js';

const mockedAnnounce = vi.mocked(mockAnnounce);

const makeMeta = (trackers?: string[]) => baseMeta(trackers ? { trackers } : {});

describe('Announcer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return success and update state on successful announce', async () => {
    mockedAnnounce.mockResolvedValue(successResponse());

    const seedState = makeSeedState();
    const emState = makeEmulatorState();

    const result = await performAnnounce({ meta: makeMeta(), seedState: seedState, emulatorState: emState, profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0 });

    expect(result.success).toBe(true);
    expect(result.consecutiveFailures).toBe(0);
    expect(result.response?.seeders).toBe(10);
    expect(result.response?.leechers).toBe(5);
    expect(seedState.uploaded).toBe(5000);
    expect(seedState.announceCount).toBe(1);
    expect(emState.announceCount).toBe(1);
    expect(emState.startedAnnouncesSent).toBe(1);
  });

  it('should add upload delta to uploaded total', async () => {
    mockedAnnounce.mockResolvedValue(successResponse());

    const seedState = makeSeedState();
    seedState.uploaded = 1000;
    const emState = makeEmulatorState();

    const result = await performAnnounce({ meta: makeMeta(), seedState: seedState, emulatorState: emState, profile: makeProfile(), event: '', port: 12345, uploadDelta: 5000 });

    expect(result.success).toBe(true);
    expect(seedState.uploaded).toBe(6000);
  });

  it('should not increment startedAnnouncesSent on regular announce', async () => {
    mockedAnnounce.mockResolvedValue(successResponse());

    const emState = makeEmulatorState();

    await performAnnounce({ meta: makeMeta(), seedState: makeSeedState(), emulatorState: emState, profile: makeProfile(), event: '', port: 12345, uploadDelta: 0 });

    expect(emState.startedAnnouncesSent).toBe(0);
  });

  it('should increment consecutive failures on tracker failure reason', async () => {
    mockedAnnounce.mockResolvedValue(successResponse({
      failureReason: 'Torrent not found',
    }));

    const result = await performAnnounce({ meta: makeMeta(), seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0, trackerIndex: 0, consecutiveFailures: 0 });

    expect(result.success).toBe(false);
    expect(result.consecutiveFailures).toBe(1);
    expect(result.error).toBe('Torrent not found');
  });

  it('should increment consecutive failures on network error', async () => {
    mockedAnnounce.mockRejectedValue(new Error('Connection timeout'));

    const result = await performAnnounce({ meta: makeMeta(), seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0, trackerIndex: 0, consecutiveFailures: 2 });

    expect(result.success).toBe(false);
    expect(result.consecutiveFailures).toBe(3);
    expect(result.error).toBe('Connection timeout');
  });

  it('should switch tracker after MAX_CONSECUTIVE_FAILURES (5)', async () => {
    mockedAnnounce.mockRejectedValue(new Error('timeout'));

    const meta = makeMeta([
      'http://tracker1.example.com/announce',
      'http://tracker2.example.com/announce',
    ]);

    const result = await performAnnounce({ meta: meta, seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0, trackerIndex: 0, consecutiveFailures: 4 });

    expect(result.success).toBe(false);
    expect(result.trackerIndex).toBe(1);
    expect(result.consecutiveFailures).toBe(0);
  });

  it('should not switch tracker if only one tracker available', async () => {
    mockedAnnounce.mockRejectedValue(new Error('timeout'));

    const result = await performAnnounce({ meta: makeMeta(), seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0, trackerIndex: 0, consecutiveFailures: 4 });

    expect(result.trackerIndex).toBe(0);
    expect(result.consecutiveFailures).toBe(5);
  });

  it('should wrap around tracker index', async () => {
    mockedAnnounce.mockRejectedValue(new Error('timeout'));

    const meta = makeMeta([
      'http://tracker1.example.com/announce',
      'http://tracker2.example.com/announce',
    ]);

    const result = await performAnnounce({ meta: meta, seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0, trackerIndex: 1, consecutiveFailures: 4 });

    expect(result.trackerIndex).toBe(0);
    expect(result.consecutiveFailures).toBe(0);
  });

  it('should return error when no trackers available', async () => {
    const meta = makeMeta([]);

    const result = await performAnnounce({ meta: meta, seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0 });

    expect(result.success).toBe(false);
    expect(result.error).toBe('No trackers available');
    expect(mockedAnnounce).not.toHaveBeenCalled();
  });

  it('should reset consecutive failures on success', async () => {
    mockedAnnounce.mockResolvedValue(successResponse());

    const result = await performAnnounce({ meta: makeMeta(), seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: '', port: 12345, uploadDelta: 0, trackerIndex: 0, consecutiveFailures: 3 });

    expect(result.success).toBe(true);
    expect(result.consecutiveFailures).toBe(0);
  });

  it('should call refresh functions for key and peerId', async () => {
    vi.mocked(shouldRefreshKey).mockReturnValue(true);
    vi.mocked(shouldRefreshPeerId).mockReturnValue(true);
    mockedAnnounce.mockResolvedValue(successResponse());

    const emState = makeEmulatorState();
    await performAnnounce({ meta: makeMeta(), seedState: makeSeedState(), emulatorState: emState, profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0 });

    expect(shouldRefreshKey).toHaveBeenCalled();
    expect(shouldRefreshPeerId).toHaveBeenCalled();
    expect(emState.key).toBe('newkey');
    expect(emState.peerId).toEqual(Buffer.from('newpeerid12345678901'));
  });

  it('should handle failureReason with tracker switch', async () => {
    mockedAnnounce.mockResolvedValue(successResponse({
      failureReason: 'Access denied',
    }));

    const meta = makeMeta([
      'http://tracker1.example.com/announce',
      'http://tracker2.example.com/announce',
    ]);

    const result = await performAnnounce({ meta: meta, seedState: makeSeedState(), emulatorState: makeEmulatorState(), profile: makeProfile(), event: 'started', port: 12345, uploadDelta: 0, trackerIndex: 0, consecutiveFailures: 4 });

    expect(result.trackerIndex).toBe(1);
    expect(result.consecutiveFailures).toBe(0);
  });

  it.each([
    ['a private torrent with a profile that sends them', true, true, ['2001:db8::10']],
    ['a public torrent', false, true, undefined],
    ['a profile that does not send them', true, false, undefined],
  ])('passes local addresses only for %s', async (_label, isPrivate, flag, expected) => {
    mockedAnnounce.mockResolvedValue(successResponse());

    await performAnnounce({
      meta: baseMeta({ isPrivate }),
      seedState: makeSeedState(),
      emulatorState: makeEmulatorState(),
      profile: makeProfile({ announceLocalAddresses: flag }),
      event: '',
      port: 12345,
      uploadDelta: 0,
    });

    const params = mockedAnnounce.mock.calls[0]![2];
    expect(params.localAddresses?.ipv6).toEqual(expected);
  });
});
