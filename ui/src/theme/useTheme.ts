import { ref, watchEffect } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { resolveTheme, resolveColorStyle } from './themes';

const previewTheme = ref<string | null>(null);
const previewColorStyle = ref<string | null>(null);

export function previewAppearance(theme: string | null, colorStyle: string | null): void {
  previewTheme.value = theme;
  previewColorStyle.value = colorStyle;
}

export function clearAppearancePreview(): void {
  previewTheme.value = null;
  previewColorStyle.value = null;
}

const prefersDark = ref(true);
if (typeof window !== 'undefined' && window.matchMedia) {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  prefersDark.value = query.matches;
  query.addEventListener('change', (e) => { prefersDark.value = e.matches; });
}

const APPEARANCE_KEY = 'seedr-appearance';

interface Appearance {
  theme?: string;
  colorStyle?: string;
}

function readCachedAppearance(): Appearance {
  try {
    return JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? '{}') as Appearance;
  } catch {
    return {};
  }
}

function applyAppearance({ theme, colorStyle }: Appearance): void {
  const style = resolveColorStyle(colorStyle);
  const root = document.documentElement;
  root.dataset['theme'] = resolveTheme(theme);
  root.dataset['colorStyle'] = style === 'auto' ? (prefersDark.value ? 'dark' : 'light') : style;
}

export function useCachedTheme(): void {
  const cached = readCachedAppearance();
  watchEffect(() => applyAppearance(cached));
}

export function useTheme(): void {
  const store = useSeedrStore();

  watchEffect(() => {
    applyAppearance({
      theme: previewTheme.value ?? store.config?.theme,
      colorStyle: previewColorStyle.value ?? store.config?.colorStyle,
    });
  });

  watchEffect(() => {
    if (!store.config) return;
    const saved: Appearance = { theme: store.config.theme, colorStyle: store.config.colorStyle };
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify(saved));
  });
}
