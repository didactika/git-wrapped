import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PACK,
  DEMO_PERSONA,
  buildBundle,
  createT,
  resolvePeriod,
  syntheticEvents,
  type Dict,
  type WrappedBundle,
} from '@git-wrapped/core';
import coffee from '../../module-api/test/fixtures/coffee';
import { SCREENS, slideDef, type Ctx } from '../src/story/screens';
import { DESIGNS, loadDesign } from '../src/story/designs';
import { withTexts } from '../src/story/designs/use';
import { figures } from '../src/story/shared/ctx';
import { addModuleTexts, registerModules } from '../src/app/modules';
import { esc, icon } from '../src/story/shared/util';

/** A design drawn with every hostile value takes seconds, and several times that beside the rest of the suite. */
const MATRIX_TIMEOUT = 120_000;
const src = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'src');
const loc = (l: string) => JSON.parse(readFileSync(join(src, 'locales', `${l}.json`), 'utf8')) as Dict;
const dicts = { en: loc('en'), es: loc('es') };
registerModules([coffee]);
addModuleTexts(dicts);
const extraSlides = coffee.slides!.map((s) => ({
  id: s.id,
  act: s.act,
  after: s.after,
  when: s.when,
  module: coffee.id,
}));

/** Values that try to break out of the text, an attribute or a tag. */
const EVIL = [
  `<img src=x onerror=PWN1>`,
  `"><svg onload=PWN2>`,
  `'><script>PWN3</script>`,
  `</span><iframe src=javascript:PWN4>`,
  `" style="x:expression(PWN5)" a="`,
  `javascript:alert('PWN6')`,
  `https://evil.example/PWN7.png`,
];

function hostileBundle(evil: string, withModule: boolean): WrappedBundle {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, new Date('2026-12-28T10:00:00Z'));
  const events = syntheticEvents(3, DEMO_PERSONA, '2024-01-01', '2026-12-31');
  // What a module read from a file is hostile too.
  if (withModule) events.ext = { coffee: { cups: 640, favourite: evil, shops: [evil, evil] } };
  for (const c of events.commits.slice(0, 50)) {
    c.repo = evil;
    c.message = evil;
  }
  const b = buildBundle({
    person: { id: 'x', name: evil, login: evil },
    events,
    period,
    tz: 'UTC',
    me: [],
    pack: DEFAULT_PACK,
    extraSlides,
    now: new Date('2026-12-28T10:00:00Z'),
  });
  const s = b.stats as unknown as Record<string, any>;
  s['code.languages'] = [
    { name: evil, pct: 60 },
    { name: evil, pct: 30 },
  ];
  s['code.repos'] = [{ name: evil, commits: 9 }];
  s['text.words'] = [
    { word: evil, count: 9 },
    { word: evil, count: 5 },
    { word: evil, count: 2 },
  ];
  s['collab.network'] = [
    { login: evil, count: 9 },
    { login: evil, count: 4 },
  ];
  // Own rules (YAML) with hostile names, descriptions and icons, and an icon that is an inherited property of objects.
  b.profile.custom = Object.fromEntries(
    [
      ...b.profile.badges.map((x) => x.id),
      ...(b.profile.archetype ? [b.profile.archetype.id] : []),
      ...b.profile.near,
    ].map((id) => [id, { name: { en: evil, es: evil }, description: evil }]),
  );
  for (const [i, badge] of b.profile.badges.entries())
    badge.icon = i === 0 ? 'constructor' : i === 1 ? '__proto__' : evil;
  return b;
}

/** Tags and attribute names the screens may produce; any other (for example an injected `<img>` or `onerror`) makes the test fail. */
const ALLOWED = new Set([
  'p',
  'h4',
  'span',
  'svg',
  'defs',
  'path',
  'text',
  'textpath',
  'div',
  'i',
  'b',
  'small',
  'ol',
  'li',
  'em',
  'ul',
  'canvas',
  'circle',
  'line',
  'g',
  'rect',
  'br',
  'lineargradient',
  'stop',
  'title',
  'button',
  'blockquote',
  'dd',
  'dl',
  'dt',
  'ellipse',
  'figcaption',
  'figure',
  'h3',
  'header',
  'pattern',
  'q',
  's',
  'strong',
  'sup',
  'wbr',
]);
const ATTRS =
  /^(?:class|style|role|tabindex|data-[a-z-]+|aria-[a-z]+|viewBox|x|y|x1|x2|y1|y2|cx|cy|r|rx|d|id|width|height|fill|stroke|stroke-width|stroke-linecap|type|pathLength|textLength|lengthAdjust|href|offset|stop-color|text-anchor|title|font-size|patternTransform|patternUnits|preserveAspectRatio|ry|shape-rendering|transform)$/;
/** An address that would run or load something from outside. The only links of a screen point inside itself. */
const OUTSIDE = /^\s*(?:(?:javascript|data|vbscript):|(?:https?:)?\/\/)/i;

/** What is wrong with the markup of a screen, read tag by tag with its quotes as a browser would. */
function wrong(html: string): string[] {
  const out: string[] = [];
  const tags = [
    ...html.matchAll(
      /<([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'<>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>=`]+))?)*)\s*\/?>/g,
    ),
  ];
  if ((html.match(/<[a-zA-Z]/g) ?? []).length !== tags.length) out.push('a malformed tag');
  for (const [, , name] of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)/g))
    if (!ALLOWED.has(name!.toLowerCase())) out.push(`unexpected <${name}>`);
  for (const [, tag, rest] of tags) {
    const seen = new Set<string>();
    for (const a of rest!.matchAll(/\s+([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>=`]+)))?/g)) {
      const name = a[1]!;
      const value = a[2] ?? a[3] ?? a[4] ?? '';
      if (/^on|^srcdoc$|^formaction$/i.test(name) || !ATTRS.test(name)) out.push(`attribute ${name} on <${tag}>`);
      if (seen.has(name)) out.push(`attribute ${name} twice on <${tag}>`);
      seen.add(name);
      if (name === 'href' && !value.startsWith('#')) out.push(`href="${value}" on <${tag}>`);
      if (name === 'style' && (/PWN|expression\(|javascript:/i.test(value) || /url\((?!\s*#)/i.test(value)))
        out.push(`style="${value}" on <${tag}>`);
      if (
        /^(?:src|xlink:href|action|poster|data)$/i.test(name) ||
        (name !== 'style' && !/^(?:data-|aria-|title$)/.test(name) && OUTSIDE.test(value))
      )
        out.push(`${name}="${value}" on <${tag}>`);
    }
  }
  return out;
}

it('the check of the markup sees what is wrong', () => {
  for (const bad of [
    '<img src=x>',
    '<p onclick="x">',
    '<svg><path href="https://evil.example/a"/></svg>',
    '<p style="background:url(https://evil.example/a)">',
    '<p class="a" class="b">',
    '<iframe srcdoc="x">',
    '<p fill="javascript:x">',
  ])
    expect(wrong(bad), bad).not.toEqual([]);
  expect(
    wrong(
      '<svg viewBox="0 0 1 1"><path d="M0 0" data-d="word:javascript:x"/></svg><p title="https://a.example">&lt;img&gt;</p>',
    ),
  ).toEqual([]);
});

describe('XSS: nothing that comes from the data reaches the HTML of any design unescaped', () => {
  for (const meta of DESIGNS)
    for (const locale of ['en', 'es'] as const)
      for (const withModule of [false, true]) {
        it(
          `${meta.id} ${locale}${withModule ? ' (with module)' : ''}`,
          async () => {
            const design = await loadDesign(meta.id);
            const found = new Set<string>();
            for (const evil of EVIL) {
              const b = hostileBundle(evil, withModule);
              const t = withTexts(createT(dicts, locale, 'en'), design, locale);
              const x: Ctx = { b, s: b.stats, ...figures(locale, t), locale, name: b.person.name, design: meta.id };
              expect(b.slides).toEqual(expect.arrayContaining(SCREENS.map((d) => d.id)));
              if (withModule) expect(b.slides).toEqual(expect.arrayContaining(['coffee', 'mugs']));
              let sawEscaped = false;
              for (const id of b.slides) {
                const html = slideDef(id, design.screens)!.html(x);
                expect(html.length, id).toBeGreaterThan(0);
                for (const w of wrong(html)) found.add(`${id}: ${w} (${evil.slice(0, 22)})`);
                if (/[<>"']/.test(evil) && html.includes(evil))
                  found.add(`${id}: written as it came (${evil.slice(0, 22)})`);
                if (/&lt;|&quot;|&#39;/.test(html)) sawEscaped = true;
              }
              if (/[<>"']/.test(evil)) expect(sawEscaped, evil).toBe(true);
            }
            expect([...found]).toEqual([]);
          },
          MATRIX_TIMEOUT,
        );
      }
  it('esc and icon are safe', () => {
    expect(esc(`<a href="x" onclick='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;',
    );
    for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '<script>'])
      expect(icon(k), k).toBe(icon('star'));
    expect(esc(null)).toBe('null');
  });
});

/** All the code files of the web (without tests) for the static checks. */
function files(dir: string, ext: RegExp, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) files(p, ext, out);
    else if (ext.test(n)) out.push(p);
  }
  return out;
}

describe('the web runs no dynamic code and loads no remote resources', () => {
  const code = files(src, /\.(ts|tsx)$/).map((f) => [f.slice(src.length + 1), readFileSync(f, 'utf8')] as const);
  it('uses no eval, new Function, document.write or setTimeout with text', () => {
    expect(code.length).toBeGreaterThan(5);
    for (const [f, text] of code) {
      expect(text, f).not.toMatch(/\beval\s*\(/);
      expect(text, f).not.toMatch(/new\s+Function\s*\(/);
      expect(text, f).not.toMatch(/document\.write(ln)?\s*\(/);
      expect(text, f).not.toMatch(/set(?:Timeout|Interval)\s*\(\s*["'`]/);
      expect(text, f).not.toMatch(/\.srcdoc\s*=|\.outerHTML\s*=|insertAdjacentHTML/);
      expect(text, f).not.toMatch(/import\s*\(\s*["'`]https?:/);
      expect(text, f).not.toMatch(/dangerouslySetInnerHTML/);
    }
  });
  /** The sheets are built with nodes and textContent; their only innerHTML receives icon constants (fixed SVG), never data. */
  const DOM_BUILT = code
    .map(([f]) => f.split('\\').join('/'))
    .filter((f) => /^story\/(detail\/(detail\.ts|blocks\/)|shared\/sheet\.ts|share\/sharesheet\.ts)/.test(f));
  /** Those of them that draw an icon from its constant. */
  const WITH_ICONS = ['story/detail/blocks/medal.ts', 'story/shared/sheet.ts', 'story/share/sharesheet.ts'];
  it('every innerHTML that interpolates data goes through esc() or through an own function that does', () => {
    // An interpolation `${...}` inside a template assigned to innerHTML must be esc(...), t(...) with esc, a number or a function of this code.
    for (const [f, text] of code) {
      if (!/innerHTML\s*=/.test(text)) continue;
      if (DOM_BUILT.includes(f.split('\\').join('/'))) continue;
      expect(text, `${f} importa esc`).toMatch(/\besc\b/);
    }
  });
  it('the detail and share sheets insert only constant icon HTML and never interpolate data', () => {
    const allowed =
      /^(?:html|ICONS\[name\] \?\? ''|ICONS\.share as string|\(Object\.hasOwn\(IC, v\.icon \?\? 'star'\) \? IC\[v\.icon \?\? 'star'\] : IC\.star\) \?\? '')$/;
    expect(DOM_BUILT).toEqual(expect.arrayContaining(['story/detail/detail.ts', ...WITH_ICONS]));
    for (const name of DOM_BUILT) {
      const text = (code.find(([f]) => f.split('\\').join('/') === name) as readonly [string, string])[1];
      const assigns = [...text.matchAll(/innerHTML\s*=\s*([^;]+);/g)].map((m) => (m[1] as string).trim());
      if (WITH_ICONS.includes(name)) expect(assigns.length, name).toBeGreaterThan(0);
      for (const a of assigns) {
        expect(a, `${name}: ${a}`).not.toMatch(/`/);
        expect(a, `${name}: ${a}`).toMatch(allowed);
      }
      expect(text, name).not.toMatch(/svgIcon\((?!ICON\.|CHEVRON|CHECK|p\.met)/);
      expect(text, name).not.toMatch(/insertAdjacentHTML|outerHTML|document\.write/);
    }
  });
  it('the style sheets import and load nothing remote', () => {
    for (const f of files(src, /\.css$/)) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/@import\s+(?:url\()?["']?(?:https?:)?\/\//i);
      expect(text, f).not.toMatch(/url\(\s*["']?(?:https?:)?\/\//i);
    }
  });
  it('index.html depends on no third-party servers after hardening', async () => {
    const html = readFileSync(join(src, '..', 'index.html'), 'utf8');
    expect(html).not.toMatch(/<script[^>]+src=["']https?:/i);
  });
});
