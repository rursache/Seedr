import { ref } from 'vue';
import { io, Socket } from 'socket.io-client';
import { notifySessionExpired } from './session-expiry';

const socket = ref<Socket | null>(null);
const connected = ref(false);

export function useSocket() {
  if (!socket.value) {
    const s = io(window.location.origin, {
      transports: ['websocket', 'polling'],
    });

    s.on('connect', () => {
      connected.value = true;
    });

    s.on('disconnect', () => {
      connected.value = false;
    });

    s.on('connect_error', (err) => {
      if (err.message === 'Unauthorized') notifySessionExpired();
    });

    socket.value = s;
  }

  return {
    socket: socket.value,
    connected,
  };
}

export function reconnectSocket(): void {
  if (socket.value && !socket.value.connected) socket.value.connect();
}

export function disconnectSocket(): void {
  socket.value?.disconnect();
}
