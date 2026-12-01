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

export function useTheme(): void {
  const store = useSeedrStore();

  watchEffect(() => {
    const theme = resolveTheme(previewTheme.value ?? store.config?.theme);
    const style = resolveColorStyle(previewColorStyle.value ?? store.config?.colorStyle);
    const resolved = style === 'auto' ? (prefersDark.value ? 'dark' : 'light') : style;

    const root = document.documentElement;
    root.dataset['theme'] = theme;
    root.dataset['colorStyle'] = resolved;
  });
}
