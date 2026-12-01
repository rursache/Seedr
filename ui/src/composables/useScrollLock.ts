import { onScopeDispose, watch, type WatchSource } from 'vue';

let locks = 0;
let saved: { overflow: string; paddingRight: string } | null = null;

function lock(): void {
  if (locks++ > 0) return;
  const root = document.documentElement;
  const scrollbar = window.innerWidth - root.clientWidth;
  saved = { overflow: root.style.overflow, paddingRight: root.style.paddingRight };
  root.style.overflow = 'hidden';
  if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`;
}

function unlock(): void {
  if (locks === 0 || --locks > 0) return;
  const root = document.documentElement;
  root.style.overflow = saved?.overflow ?? '';
  root.style.paddingRight = saved?.paddingRight ?? '';
  saved = null;
}

export function useScrollLock(active: WatchSource<boolean>): void {
  let held = false;

  const set = (next: boolean) => {
    if (next === held) return;
    held = next;
    if (next) lock();
    else unlock();
  };

  watch(active, set, { immediate: true });
  onScopeDispose(() => set(false));
}
