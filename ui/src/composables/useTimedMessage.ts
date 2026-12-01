import { onScopeDispose, ref } from 'vue';

export interface TimedMessage {
  text: string;
  error: boolean;
}

export interface ShowOptions {
  error?: boolean;
  duration?: number;
  onExpire?: () => void;
}

export function useTimedMessage(defaultDuration = 3000) {
  const message = ref<TimedMessage | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function clear() {
    clearTimeout(timer);
    message.value = null;
  }

  function show(text: string, { error = false, duration = defaultDuration, onExpire }: ShowOptions = {}) {
    clearTimeout(timer);
    message.value = { text, error };
    timer = setTimeout(() => {
      message.value = null;
      onExpire?.();
    }, duration);
  }

  onScopeDispose(() => clearTimeout(timer));

  return { message, show, clear };
}
