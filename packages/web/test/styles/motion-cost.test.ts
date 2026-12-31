import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// What made the animations lag stays out of the style sheets. Read from the sources, so it cannot be flaky.
const src = join(__dirname, '../../src');
const sheets = readdirSync(src).filter((f) => f.endsWith('.css')).map((f) => [f, readFileSync(join(src, f), 'utf8')] as const);
const keyframes = (css: string) => [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)].map((m) => ({ name: m[1] as string, body: m[2] as string }));

describe('cost of the animations', () => {
  it('animates no property that lays the page out or repaints a shadow on every frame', () => {
    const costly = /(?:[{;]|^)\s*(width|height|top|left|right|bottom|margin[\w-]*|padding[\w-]*|box-shadow|backdrop-filter)\s*:/;
    // One bar of a few pixels in the administration, and the glow of one dot of the streak (measured: nothing to gain).
    const allowed = new Set(['admin.css:pace', 'story.css:pulse']);
    const found = sheets.flatMap(([file, css]) => keyframes(css).filter((k) => costly.test(k.body.replace(/[^{}]*\{/g, '{'))).map((k) => `${file}:${k.name}`));
    expect(found.filter((f) => !allowed.has(f))).toEqual([]);
  });

  it('puts no blend mode over the story: it recomposes the whole screen on every frame of the glows', () => {
    expect(sheets.filter(([file, css]) => file.startsWith('story') && /mix-blend-mode/.test(css)).map(([file]) => file)).toEqual([]);
  });

  it('finds the keyframes it is meant to read', () => {
    expect(sheets.flatMap(([, css]) => keyframes(css)).map((k) => k.name)).toEqual(expect.arrayContaining(['fill', 'bar-fill', 'bar-y', 'drift', 'pace']));
  });
});
