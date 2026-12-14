import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMock, jsonResponse, resetStoreEnv } from '../../helpers';

const socketControls = vi.hoisted(() => ({ reconnectSocket: vi.fn(), disconnectSocket: vi.fn() }));
vi.mock('@ui/services/socket', () => socketControls);

import { useAuth } from '@ui/features/auth/useAuth';
import { getConfig } from '@ui/services/api';

describe('useAuth', () => {
  beforeEach(() => {
    resetStoreEnv();
    socketControls.reconnectSocket.mockReset();
    socketControls.disconnectSocket.mockReset();
  });

  async function signedOutWithAuth() {
    fetchMock().mockResolvedValueOnce(jsonResponse({ enabled: true, authenticated: false }) as any);
    const auth = useAuth();
    await auth.check();
    return auth;
  }

  it('shows the dashboard directly when authentication is disabled', async () => {
    fetchMock().mockResolvedValueOnce(jsonResponse({ enabled: false, authenticated: true }) as any);
    const auth = useAuth();

    await auth.check();

    expect(auth.status.value).toBe('signed-in');
    expect(auth.enabled.value).toBe(false);
  });

  it('asks for credentials when no session exists', async () => {
    const auth = await signedOutWithAuth();

    expect(auth.status.value).toBe('signed-out');
    expect(auth.enabled.value).toBe(true);
  });

  it('signs in, reconnects the socket and reports rejected attempts', async () => {
    const auth = await signedOutWithAuth();

    fetchMock().mockResolvedValueOnce(jsonResponse({ error: 'Invalid' }, false, 401) as any);
    expect(await auth.login('admin', 'nope')).toBe('invalid');
    expect(auth.status.value).toBe('signed-out');

    fetchMock().mockResolvedValueOnce(jsonResponse({ error: 'Slow down' }, false, 429) as any);
    expect(await auth.login('admin', 'nope')).toBe('throttled');

    fetchMock().mockResolvedValueOnce(jsonResponse({ authenticated: true }) as any);
    expect(await auth.login('admin', 'secret')).toBe('ok');
    expect(auth.status.value).toBe('signed-in');
    expect(socketControls.reconnectSocket).toHaveBeenCalledTimes(1);
    expect(fetchMock()).toHaveBeenLastCalledWith('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'secret' }),
    });
  });

  it('returns to the login page when an API call answers 401', async () => {
    const auth = await signedOutWithAuth();
    fetchMock().mockResolvedValueOnce(jsonResponse({ authenticated: true }) as any);
    await auth.login('admin', 'secret');

    fetchMock().mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, false, 401) as any);
    await expect(getConfig()).rejects.toThrow('HTTP 401');

    expect(auth.status.value).toBe('signed-out');
    expect(socketControls.disconnectSocket).toHaveBeenCalledTimes(1);
  });

  it('signs out through the API and drops the socket', async () => {
    const auth = await signedOutWithAuth();
    fetchMock().mockResolvedValueOnce(jsonResponse({ authenticated: true }) as any);
    await auth.login('admin', 'secret');

    fetchMock().mockResolvedValueOnce(jsonResponse({}, true, 204) as any);
    await auth.logout();

    expect(fetchMock()).toHaveBeenLastCalledWith('/api/auth/logout', { method: 'POST' });
    expect(auth.status.value).toBe('signed-out');
    expect(socketControls.disconnectSocket).toHaveBeenCalledTimes(1);
  });

  it('falls back to the dashboard when the session check fails', async () => {
    fetchMock().mockRejectedValueOnce(new Error('offline'));
    const auth = useAuth();

    await auth.check();

    expect(auth.status.value).toBe('unreachable');
  });
});
