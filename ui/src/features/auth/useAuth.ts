import { readonly, ref } from 'vue';
import { getSession, postLogin, postLogout } from '@/services/api';
import { onSessionExpired } from '@/services/session-expiry';
import { disconnectSocket, reconnectSocket } from '@/services/socket';
import type { LoginOutcome } from '@/types';

export type AuthStatus = 'checking' | 'signed-out' | 'signed-in' | 'unreachable';

const status = ref<AuthStatus>('checking');
const enabled = ref(false);

function signOutLocally(): void {
  if (!enabled.value) return;
  disconnectSocket();
  status.value = 'signed-out';
}

async function check(): Promise<void> {
  try {
    const session = await getSession();
    enabled.value = session.enabled;
    status.value = session.authenticated ? 'signed-in' : 'signed-out';
  } catch {
    status.value = 'unreachable';
  }
}

async function login(username: string, password: string): Promise<LoginOutcome> {
  const outcome = await postLogin(username, password);
  if (outcome === 'ok') {
    status.value = 'signed-in';
    reconnectSocket();
  }
  return outcome;
}

async function logout(): Promise<void> {
  await postLogout();
  signOutLocally();
}

onSessionExpired(signOutLocally);

export function useAuth() {
  return {
    status: readonly(status),
    enabled: readonly(enabled),
    check,
    login,
    logout,
    signOutLocally,
  };
}
