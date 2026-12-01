import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import { useTimedMessage } from '@ui/composables/useTimedMessage';

describe('useTimedMessage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function create(duration?: number) {
    const scope = effectScope();
    const timed = scope.run(() => useTimedMessage(duration))!;
    return { scope, ...timed };
  }

  it('hides the message after the default duration', () => {
    const { message, show } = create();

    show('Saved');
    expect(message.value).toEqual({ text: 'Saved', error: false });

    vi.advanceTimersByTime(2999);
    expect(message.value).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(message.value).toBeNull();
  });

  it('restarts the timer when a new message replaces the old one', () => {
    const { message, show } = create(1000);

    show('First');
    vi.advanceTimersByTime(800);
    show('Second', { error: true });
    vi.advanceTimersByTime(800);

    expect(message.value).toEqual({ text: 'Second', error: true });
  });

  it('runs the expiry callback after clearing the message', () => {
    const { message, show } = create();
    const seen: Array<unknown> = [];

    show('Saved', { duration: 800, onExpire: () => seen.push(message.value) });
    vi.advanceTimersByTime(800);

    expect(seen).toEqual([null]);
  });

  it('cancels a pending expiry when cleared or disposed', () => {
    const onExpire = vi.fn();
    const first = create();
    first.show('a', { onExpire });
    first.clear();
    expect(first.message.value).toBeNull();

    const second = create();
    second.show('b', { onExpire });
    second.scope.stop();

    vi.runAllTimers();
    expect(onExpire).not.toHaveBeenCalled();
  });
});
