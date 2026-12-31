import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'src');
const css = readFileSync(join(src, 'features', 'journey', 'journey.css'), 'utf8');
const app = readFileSync(join(src, 'app.css'), 'utf8');

/** Colour tokens declared in a block of CSS. */
const tokens = (block: string): Record<string, string> => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1] as string, (m[2] as string).toLowerCase()]));
const lightBlock = /\.jx-page\{([^}]*)\}/.exec(css)?.[1] ?? '';
const darkBlock = /prefers-color-scheme:dark\)\{:root:not\(\[data-theme="light"\]\) \.jx-page\{([^}]*)\}/.exec(css)?.[1] ?? '';
const forcedDark = /:root\[data-theme="dark"\] \.jx-page\{([^}]*)\}/.exec(css)?.[1] ?? '';
const light = tokens(lightBlock); const dark = tokens(darkBlock);

const lum = (hex: string): number => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number); };
const contrast = (a: string, b: string): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x as number) + 0.05) / ((y as number) + 0.05); };
/** CIE Lab distance (ΔE76) between two colours: do they look different? */
function lab(hex: string): [number, number, number] {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  const X = (0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.95047; const Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; const Z = (0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const dE = (a: string, b: string): number => { const [p, q] = [lab(a), lab(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

/** The card colour behind the charts, read from the app tokens (white and #343a40 in the Didactika set). */
const cardLight = tokens(/:root\{([^}]*)\}/.exec(app)?.[1] ?? '')['bs-card-bg'] ?? '#ffffff';
const cardDark = tokens(/prefers-color-scheme:dark\)\{:root\{([^}]*)\}/.exec(app)?.[1] ?? '')['bs-card-bg'] ?? '#343a40';
const SERIES = ['jx-c1', 'jx-c2', 'jx-c3', 'jx-c4', 'jx-c5', 'jx-c6', 'jx-c7', 'jx-c8'];
const MARKS = [...SERIES, 'jx-other', 'jx-ghost', 'jx-up', 'jx-down'];

describe('statistics palette', () => {
  it('declares the same colours in light and dark (and in forced dark)', () => {
    expect(Object.keys(light).sort()).toEqual(Object.keys(dark).sort()); expect(Object.keys(light).length).toBeGreaterThanOrEqual(12);
    expect(tokens(forcedDark)).toEqual(dark);
  });
  for (const [name, set, card] of [['claro', light, cardLight], ['oscuro', dark, cardDark]] as const) {
    it(`each mark has at least 3:1 contrast with the card (${name}, WCAG 1.4.11)`, () => {
      for (const k of MARKS) expect(contrast(set[k] as string, card), `${k} ${set[k]} sobre ${card}`).toBeGreaterThanOrEqual(3);
    });
    it(`the series can be told apart (${name})`, () => {
      for (let i = 0; i < SERIES.length; i++) for (let j = i + 1; j < SERIES.length; j++) expect(dE(set[SERIES[i] as string] as string, set[SERIES[j] as string] as string), `${SERIES[i]} y ${SERIES[j]}`).toBeGreaterThanOrEqual(20);
    });
  }
  it('not everything is blue: there are at least five hue families', () => {
    const hue = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]; const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const d = mx - mn; if (!d) return 0; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
    const fam = new Set(SERIES.map((k) => Math.floor(hue(light[k] as string) / 45)));
    expect(fam.size).toBeGreaterThanOrEqual(5);
  });
});
