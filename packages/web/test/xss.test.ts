import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK, DEMO_PERSONA, buildBundle, createT, resolvePeriod, syntheticEvents, type Dict, type WrappedBundle } from '@git-wrapped/core';
import coffee from '../../module-api/test/fixtures/coffee';
import { slideDef, type Ctx } from '../src/story/slides';
import { addModuleTexts, registerModules } from '../src/modules';
import { esc, icon } from '../src/story/util';

const src = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'src');
const loc = (l: string) => JSON.parse(readFileSync(join(src, 'locales', `${l}.json`), 'utf8')) as Dict;
const dicts = { en: loc('en'), es: loc('es') };
registerModules([coffee]);
addModuleTexts(dicts);
const extraSlides = coffee.slides!.map((s) => ({ id: s.id, act: s.act, after: s.after, when: s.when, module: coffee.id }));

/** Valores que intentan salir del texto, de un atributo o de una etiqueta. */
const EVIL = [`<img src=x onerror=PWN1>`, `"><svg onload=PWN2>`, `'><script>PWN3</script>`, `</span><iframe src=javascript:PWN4>`, `" style="x:expression(PWN5)" a="`];

function hostileBundle(evil: string, withModule: boolean): WrappedBundle {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, new Date('2026-12-28T10:00:00Z'));
  const events = syntheticEvents(3, DEMO_PERSONA, '2024-01-01', '2026-12-31');
  // Lo que un módulo leyó de un archivo también es hostil.
  if (withModule) events.ext = { coffee: { cups: 640, favourite: evil, shops: [evil, evil] } };
  for (const c of events.commits.slice(0, 50)) { c.repo = evil; c.message = evil; }
  const b = buildBundle({ person: { id: 'x', name: evil, login: evil }, events, period, tz: 'UTC', me: [], pack: DEFAULT_PACK, extraSlides, now: new Date('2026-12-28T10:00:00Z') });
  const s = b.stats as unknown as Record<string, any>;
  s['code.languages'] = [{ name: evil, pct: 60 }, { name: evil, pct: 30 }];
  s['code.repos'] = [{ name: evil, commits: 9 }];
  s['text.words'] = [{ word: evil, count: 9 }, { word: evil, count: 5 }, { word: evil, count: 2 }];
  s['collab.network'] = [{ login: evil, count: 9 }, { login: evil, count: 4 }];
  // Reglas propias (YAML) con nombres, descripciones e iconos hostiles, y un icono que es una propiedad heredada de los objetos.
  b.profile.custom = Object.fromEntries([...b.profile.badges.map((x) => x.id), ...(b.profile.archetype ? [b.profile.archetype.id] : []), ...b.profile.near].map((id) => [id, { name: { en: evil, es: evil }, description: evil }]));
  for (const [i, badge] of b.profile.badges.entries()) badge.icon = i === 0 ? 'constructor' : i === 1 ? '__proto__' : evil;
  return b;
}

/** Nombres de atributo que puede producir el código; cualquier otro (por ejemplo un onerror inyectado) hace fallar la prueba. */
const ATTRS = /^(?:class|style|role|tabindex|data-[a-z-]+|aria-[a-z]+|viewBox|x|y|x1|x2|y1|y2|cx|cy|r|rx|d|id|width|height|fill|stroke|stroke-width|stroke-linecap|type|pathLength|textLength|lengthAdjust|href|offset|stop-color|text-anchor|title)$/;
/** Nombres de los atributos de cada etiqueta, leyendo las comillas como lo haría un navegador. */
function attributeNames(html: string): string[] {
  const names: string[] = [];
  const tagRe = /<[a-zA-Z][a-zA-Z0-9]*((?:\s+[^\s"'<>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>=`]+))?)*)\s*\/?>/g;
  const attrRe = /\s+([^\s"'<>\/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>=`]+))?/g;
  const opened = (html.match(/<[a-zA-Z]/g) ?? []).length;
  if (opened !== [...html.matchAll(tagRe)].length) throw new Error(`HTML con etiquetas mal formadas: ${opened} abiertas, ${[...html.matchAll(tagRe)].length} reconocidas`);
  for (const tag of html.matchAll(tagRe)) for (const a of (tag[1] as string).matchAll(attrRe)) names.push(a[1] as string);
  return names;
}

const ALLOWED = new Set(['p', 'h4', 'span', 'svg', 'defs', 'path', 'text', 'textpath', 'div', 'i', 'b', 'small', 'ol', 'li', 'em', 'ul', 'canvas', 'circle', 'line', 'g', 'rect', 'br', 'lineargradient', 'stop', 'title', 'button']);

describe('XSS: nada de lo que viene de los datos llega al HTML sin escapar', () => {
  for (const evil of EVIL) for (const locale of ['en', 'es'] as const) for (const withModule of [false, true]) {
    it(`${locale}${withModule ? ' (con módulo)' : ''}: ${evil.slice(0, 22)}`, () => {
      const b = hostileBundle(evil, withModule);
      const x: Ctx = { b, s: b.stats, t: createT(dicts, locale, 'en'), n: (v) => String(v), d: (v) => String(v), locale, name: b.person.name };
      let rendered = 0; let sawEscaped = false;
      if (withModule) expect(b.slides).toEqual(expect.arrayContaining(['coffee', 'mugs']));
      for (const def of b.slides.map((id) => slideDef(id)!)) {
        const html = def.html(x); rendered++;
        expect(html.length, def.id).toBeGreaterThan(0);
        const tags = [...html.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g)].map((m) => (m[1] as string).toLowerCase());
        for (const t of tags) expect(ALLOWED.has(t), `${def.id}: etiqueta inesperada <${t}>`).toBe(true);
        expect(html, def.id).not.toMatch(/<(?:script|img|iframe|object|embed|style|link|meta)\b/i);
        expect(html, def.id).not.toContain('"><svg onload');
        expect(html, def.id).not.toContain("'><script");
        for (const name of attributeNames(html)) {
          expect(name, `${def.id}: atributo inesperado`).not.toMatch(/^on|^srcdoc$|^formaction$/i);
          expect(ATTRS.test(name), `${def.id}: atributo ${name}`).toBe(true);
        }
        if (html.includes('&lt;') || html.includes('&quot;')) sawEscaped = true;
      }
      expect(rendered).toBeGreaterThan(8);
      expect(sawEscaped).toBe(true);
    });
  }
  it('esc e icon son seguros', () => {
    expect(esc(`<a href="x" onclick='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
    for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '<script>']) expect(icon(k), k).toBe(icon('star'));
    expect(esc(null)).toBe('null');
  });
});

/** Todos los archivos de código de la web (sin pruebas) para las comprobaciones estáticas. */
function files(dir: string, ext: RegExp, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) files(p, ext, out); else if (ext.test(n)) out.push(p); }
  return out;
}

describe('la web no ejecuta código dinámico ni carga recursos remotos', () => {
  const code = files(src, /\.(ts|tsx)$/).map((f) => [f.slice(src.length + 1), readFileSync(f, 'utf8')] as const);
  it('no usa eval, new Function, document.write ni setTimeout con texto', () => {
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
  /** Las hojas se construyen con nodos y textContent; su único innerHTML recibe constantes de icono (SVG fijo), nunca datos. */
  const DOM_BUILT = ['story/detail.ts', 'story/sheet.ts', 'story/sharesheet.ts'];
  it('cada innerHTML que interpola datos pasa por esc() o por una función propia que lo hace', () => {
    // Una interpolación `${...}` dentro de una plantilla asignada a innerHTML debe ser esc(...), t(...) con esc, un número o una función de este código.
    for (const [f, text] of code) {
      if (!/innerHTML\s*=/.test(text)) continue;
      if (DOM_BUILT.includes(f.split('\\').join('/'))) continue;
      expect(text, `${f} importa esc`).toMatch(/\besc\b/);
    }
  });
  it('las hojas de detalle y de compartir solo insertan HTML de iconos constantes y nunca interpolan datos', () => {
    const allowed = /^(?:html|ICONS\[name\] \?\? ''|ICONS\.share as string|\(Object\.hasOwn\(IC, v\.icon \?\? 'star'\) \? IC\[v\.icon \?\? 'star'\] : IC\.star\) \?\? '')$/;
    for (const name of DOM_BUILT) {
      const text = (code.find(([f]) => f.split('\\').join('/') === name) as readonly [string, string])[1];
      const assigns = [...text.matchAll(/innerHTML\s*=\s*([^;]+);/g)].map((m) => (m[1] as string).trim());
      expect(assigns.length, name).toBeGreaterThan(0);
      for (const a of assigns) {
        expect(a, `${name}: ${a}`).not.toMatch(/`/);
        expect(a, `${name}: ${a}`).toMatch(allowed);
      }
      expect(text, name).not.toMatch(/svgIcon\((?!ICON\.|CHEVRON|CHECK|p\.met)/);
      expect(text, name).not.toMatch(/insertAdjacentHTML|outerHTML|document\.write/);
    }
  });
  it('las hojas de estilo no importan ni cargan nada remoto', () => {
    for (const f of files(src, /\.css$/)) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/@import\s+(?:url\()?["']?(?:https?:)?\/\//i);
      expect(text, f).not.toMatch(/url\(\s*["']?(?:https?:)?\/\//i);
    }
  });
  it('index.html no depende de servidores de terceros tras endurecerlo', async () => {
    const html = readFileSync(join(src, '..', 'index.html'), 'utf8');
    expect(html).not.toMatch(/<script[^>]+src=["']https?:/i);
  });
});
