import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TONES, langTone, toneOf } from '../../src/story/model';

const read = (f: string) => readFileSync(fileURLToPath(new URL(`../../src/${f}`, import.meta.url)), 'utf8');
const css = read('story.css');

type Rgb = [number, number, number];
const rgb = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const lum = (c: Rgb): number => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: Rgb, b: Rgb): number => { const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]; return (hi + 0.05) / (lo + 0.05); };
const mix = (a: Rgb, b: Rgb, k: number): Rgb => a.map((v, i) => v * k + b[i]! * (1 - k)) as Rgb;

describe('palettes of the sheets', () => {
  it('each tone reads with AA contrast as text and as fill, in light and dark', () => {
    for (const tone of TONES) {
      const m = new RegExp(`data-tone="${tone}"\\]\\{--tone-l:(#[0-9a-f]{6});--tone-d:(#[0-9a-f]{6})\\}`).exec(css);
      expect(m, tone).not.toBeNull();
      // [colour of the tone, background of the sheet, background of the cards, text on the tone]
      for (const [fg, sheet, soft, on] of [[m![1]!, '#ffffff', '#f8f9fa', '#ffffff'], [m![2]!, '#343a40', '#292e33', '#10121c']] as const) {
        expect(contrast(rgb(fg), rgb(sheet)), `${tone} sobre la hoja`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(rgb(fg), mix(rgb(fg), rgb(soft), 0.14)), `${tone} sobre su tinte`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(rgb(on), rgb(fg)), `text on ${tone}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('the palette comes from the screen and, for a language, from its colour', () => {
    expect(toneOf(['blue', 'white', 'lemon', 'pink'])).toBe('blue'); expect(toneOf(['ink', 'white', 'mint', 'blue'])).toBe('mint');
    expect(toneOf(['lemon', 'ink', 'blue', 'pink'])).toBe('blue'); expect(toneOf(['ink', 'white', 'white', 'blue'])).toBe('slate');
    expect([0, 1, 2, 3, 4, 9].map(langTone)).toEqual(['lemon', 'pink', 'mint', 'orange', 'slate', 'slate']);
  });
  it('the buttons of the sheet keep their colour: the general rule does not weigh more than that of each class', () => {
    expect(css).toContain(':where(.dt-layer) button{');
    expect(css).not.toMatch(/(^|\n)\.dt-layer button\{/);
    expect(read('share.css')).toMatch(/\.sh-primary\{[^}]*color:var\(--dt-on/);
  });
});
