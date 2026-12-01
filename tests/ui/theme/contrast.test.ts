import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULT_THEME, THEMES } from '@ui/theme/themes';

type Oklch = [number, number, number];
type Tokens = Record<string, Oklch>;

const themePath = (id: string) =>
  fileURLToPath(new URL(`../../../ui/src/styles/themes/${id}.css`, import.meta.url));

function parseColor(value: string): Oklch {
  const v = value.trim();
  if (v === '#fff') return [1, 0, 0];
  if (v === '#000') return [0, 0, 0];
  const m = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/.exec(v);
  if (!m) throw new Error(`Unsupported colour ${v}`);
  return [Number(m[1]) / 100, Number(m[2]), Number(m[3])];
}

function blocks(css: string): Map<string, Tokens> {
  const out = new Map<string, Tokens>();
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const tokens: Tokens = {};
    for (const [, name, value] of body!.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)) {
      tokens[name!] = parseColor(value!);
    }
    out.set(selector!.trim(), tokens);
  }
  return out;
}

const base = blocks(readFileSync(themePath(DEFAULT_THEME), 'utf-8'));
const baseDark = base.get('@theme')!;
const baseLight = { ...baseDark, ...base.get(":root[data-color-style='light']")! };

function resolve(id: string, style: 'dark' | 'light'): Tokens {
  const fallback = style === 'dark' ? baseDark : baseLight;
  if (id === DEFAULT_THEME) return fallback;
  const own = blocks(readFileSync(themePath(id), 'utf-8')).get(
    `:root[data-theme='${id}'][data-color-style='${style}']`
  )!;
  return { ...fallback, ...own };
}

function luminance([L, C, H]: Oklch): number {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (x: number) => Math.min(Math.max(x, 0), 1);
  const r = clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const bl = clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

function contrast(fg: Oklch, bg: Oklch): number {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const FLOORS: Array<[fg: string, bg: string, min: number]> = [
  ['content-body', 'surface', 7],
  ['content', 'surface-raised', 7],
  ['content-strong', 'surface-raised', 7],
  ['content-secondary', 'surface-raised', 4.5],
  ['content-muted', 'surface-raised', 3],
  ['primary-accent', 'surface-raised', 4.5],
  ['danger-accent', 'surface-raised', 4.5],
  ['warning-accent', 'surface-raised', 4.5],
  ['waiting-accent', 'surface-raised', 4.5],
  ['info-accent', 'surface-raised', 4.5],
  ['primary-bright', 'primary-soft', 3.5],
  ['danger-bright', 'danger-soft', 3.5],
  ['warning-accent', 'warning-soft', 3.5],
  ['waiting-accent', 'waiting-soft', 3.5],
  ['info-accent', 'info-soft', 3.5],
  ['on-accent', 'primary', 3],
  ['on-accent', 'danger', 3],
  ['on-accent', 'info', 3],
];

describe('theme contrast', () => {
  for (const theme of THEMES) {
    for (const style of ['dark', 'light'] as const) {
      it(`keeps ${theme.id} ${style} readable`, () => {
        const tokens = resolve(theme.id, style);
        const failures = FLOORS.flatMap(([fg, bg, min]) => {
          const ratio = contrast(tokens[fg]!, tokens[bg]!);
          return ratio < min ? [`${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`] : [];
        });
        expect(failures).toEqual([]);
      });
    }
  }
});
