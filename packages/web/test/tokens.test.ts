import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(fileURLToPath(new URL('.', import.meta.url)), '..', 'src', 'tokens.css'), 'utf8');

/** The custom properties declared inside the block that starts with `selector`. */
function block(selector: string): Record<string, string> {
  const at = css.indexOf(selector + '{'); expect(at, selector).toBeGreaterThanOrEqual(0);
  let depth = 0; let end = at + selector.length;
  for (let i = end; i < css.length; i++) { if (css[i] === '{') depth++; else if (css[i] === '}') { depth--; if (depth === 0) { end = i; break; } } }
  const out: Record<string, string> = {};
  for (const m of css.slice(at + selector.length + 1, end).matchAll(/(--[\w-]+):([^;]+);/g)) out[m[1] as string] = (m[2] as string).trim();
  return out;
}
const light = block(':root');
const dark = { ...light, ...block(':root[data-theme="dark"]') };

const lum = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number); };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };
const themes = { light, dark } as const;

describe('tokens de diseño', () => {
  for (const [name, t] of Object.entries(themes)) {
    const card = t['--bs-card-bg'] as string; const body = t['--bs-body-bg'] as string;
    describe(name, () => {
      it('el texto de cada acento (-ink) tiene contraste AA sobre la tarjeta y sobre la página', () => {
        for (let k = 1; k <= 7; k++) {
          const ink = t[`--accent-${k}-ink`] as string;
          expect(ratio(ink, card), `accent-${k}-ink / tarjeta`).toBeGreaterThanOrEqual(4.5);
          expect(ratio(ink, body), `accent-${k}-ink / página`).toBeGreaterThanOrEqual(4.5);
        }
      });
      it('los colores sólidos de los acentos y de las series se distinguen de la tarjeta (3:1)', () => {
        for (let k = 1; k <= 7; k++) expect(ratio(t[`--accent-${k}`] as string, card), `accent-${k}`).toBeGreaterThanOrEqual(3);
        for (let k = 1; k <= 8; k++) expect(ratio(t[`--series-${k}`] as string, card), `series-${k}`).toBeGreaterThanOrEqual(3);
      });
      it('el texto y el enlace principales tienen contraste AA', () => {
        const text = t['--bs-body-color'] as string; const link = t['--bs-link-color'] as string;
        expect(ratio(text, card)).toBeGreaterThanOrEqual(4.5); expect(ratio(text, body)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(link, card)).toBeGreaterThanOrEqual(4.5); expect(ratio(link, body)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(t['--ok-ink'] as string, card)).toBeGreaterThanOrEqual(4.5); expect(ratio(t['--err-ink'] as string, card)).toBeGreaterThanOrEqual(4.5);
      });
      it('el texto blanco sobre el primario (botones) tiene contraste AA', () => {
        expect(ratio('#ffffff', t['--bs-primary'] as string)).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
  it('el modo oscuro redefine cada acento, serie y color de superficie del claro', () => {
    const own = block(':root[data-theme="dark"]');
    for (let k = 1; k <= 7; k++) for (const p of [`--accent-${k}`, `--accent-${k}-ink`]) expect(own[p], p).toBeTruthy();
    for (let k = 1; k <= 8; k++) expect(own[`--series-${k}`], `series-${k}`).toBeTruthy();
    // the fallback for when the script that sets data-theme did not run must carry the same dark values
    const fb = block('@media (prefers-color-scheme:dark){:root:not([data-theme])');
    for (const key of Object.keys(own)) expect(fb[key], `respaldo sin script: ${key}`).toBe(own[key]);
  });
});
