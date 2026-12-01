export interface ThemeOption {
  id: string;
  label: string;
}

export const THEMES: ThemeOption[] = [
  { id: 'midnight', label: 'Midnight' },
  { id: 'graphite', label: 'Graphite' },
  { id: 'frost', label: 'Frost' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'forest', label: 'Forest' },
  { id: 'dune', label: 'Dune' },
  { id: 'ember', label: 'Ember' },
  { id: 'rose', label: 'Rose' },
  { id: 'amethyst', label: 'Amethyst' },
  { id: 'neon', label: 'Neon' },
];

export const DEFAULT_THEME = 'midnight';

export function resolveTheme(id: string | undefined | null): string {
  return THEMES.some((t) => t.id === id) ? (id as string) : DEFAULT_THEME;
}

export type ColorStyle = 'auto' | 'light' | 'dark';

export const COLOR_STYLES: { id: ColorStyle; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export const DEFAULT_COLOR_STYLE: ColorStyle = 'auto';

export function resolveColorStyle(id: string | undefined | null): ColorStyle {
  return COLOR_STYLES.some((s) => s.id === id) ? (id as ColorStyle) : DEFAULT_COLOR_STYLE;
}
