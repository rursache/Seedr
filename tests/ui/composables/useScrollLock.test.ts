import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { useScrollLock } from '@ui/composables/useScrollLock';

const root = { style: { overflow: '', paddingRight: '' }, clientWidth: 1009 };

beforeEach(() => {
  root.style.overflow = '';
  root.style.paddingRight = '';
  vi.stubGlobal('document', { documentElement: root });
  vi.stubGlobal('window', { innerWidth: 1024 });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function modal(initiallyOpen = false) {
  const open = ref(initiallyOpen);
  const scope = effectScope();
  scope.run(() => useScrollLock(open));
  return { open, scope };
}

describe('useScrollLock', () => {
  it('locks the page while open and compensates for the scrollbar', async () => {
    const settings = modal();
    expect(root.style.overflow).toBe('');

    settings.open.value = true;
    await nextTick();
    expect(root.style.overflow).toBe('hidden');
    expect(root.style.paddingRight).toBe('15px');

    settings.open.value = false;
    await nextTick();
    expect(root.style.overflow).toBe('');
    expect(root.style.paddingRight).toBe('');
    settings.scope.stop();
  });

  it('keeps the page locked until the last open modal closes', async () => {
    const settings = modal(true);
    const events = modal(true);

    settings.open.value = false;
    await nextTick();
    expect(root.style.overflow).toBe('hidden');

    events.open.value = false;
    await nextTick();
    expect(root.style.overflow).toBe('');
    settings.scope.stop();
    events.scope.stop();
  });

  it('releases its lock when the component goes away while open', () => {
    const settings = modal(true);
    expect(root.style.overflow).toBe('hidden');

    settings.scope.stop();
    expect(root.style.overflow).toBe('');
  });

  it('restores whatever overflow the page had before', async () => {
    root.style.overflow = 'scroll';
    const settings = modal(true);
    expect(root.style.overflow).toBe('hidden');

    settings.open.value = false;
    await nextTick();
    expect(root.style.overflow).toBe('scroll');
    settings.scope.stop();
  });
});
