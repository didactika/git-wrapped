import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ManifestSchema, buildManifest, fillWorker, finishPwa, injectHead, preparePwa, shellFiles, shortName, validateManifest, versionOf } from '../src/pwa';
import { buildCsp } from '../src/harden';
import { buildDemo, buildFromConfig } from '../src/pipeline';
import { fakeWeb } from './site-fixture';

const tmp = () => mkdtempSync(join(tmpdir(), 'gw-pwa-'));
const now = new Date('2026-12-28T10:00:00Z');

describe('manifiesto', () => {
  const m = buildManifest({ title: 'Equipo Didactika', languages: ['es', 'en'] });
  it('toma el nombre y el idioma de la configuración y usa rutas relativas', () => {
    expect(m.name).toBe('Equipo Didactika');
    expect(m.short_name).toBe('Equipo');
    expect(m.lang).toBe('es');
    expect(m.start_url).toBe('./'); expect(m.scope).toBe('./'); expect(m.display).toBe('standalone');
    expect(JSON.stringify(m)).not.toMatch(/https?:|"\//); // nada absoluto: sirve bajo cualquier ruta
    expect(m.shortcuts.map((s) => s.url)).toEqual(['./#/home', './#/journey']);
    expect(m.shortcuts[0]?.name).toBe('Abrir mi Wrapped');
  });
  it('en inglés y en otro idioma sin traducción usa el inglés', () => {
    expect(buildManifest({ title: 'T', languages: ['en'] }).shortcuts[1]?.name).toBe('My journey');
    expect(buildManifest({ title: 'T', languages: ['fr', 'en'] }).shortcuts[0]?.name).toBe('Open my Wrapped');
    expect(buildManifest({ title: 'T', languages: [] }).lang).toBe('en');
  });
  it('el nombre corto cabe bajo el icono', () => {
    expect(shortName('Wrapped')).toBe('Wrapped');
    expect(shortName('git-wrapped demo')).toBe('git-wrapped');
    expect(shortName('Departamento de ingeniería')).toBe('Departamento');
    expect(shortName('Supercalifragilístico')).toBe('Supercalifr…');
    expect(shortName('  Mi   equipo  ')).toBe('Mi equipo');
  });
  it('es válido según el esquema, también con un título largo o con símbolos', () => {
    expect(ManifestSchema.safeParse(m).success).toBe(true);
    expect(ManifestSchema.safeParse(buildManifest({ title: 'Año "2026" <Equipo> & más…', languages: ['es'] })).success).toBe(true);
    expect(ManifestSchema.safeParse(buildManifest({ title: 'x'.repeat(200), languages: ['es'] })).success).toBe(true);
  });
  it('rechaza lo que impediría instalar o sacaría la app de su ruta', () => {
    const ok = (patch: Record<string, unknown>) => ManifestSchema.safeParse({ ...m, ...patch }).success;
    expect(ok({})).toBe(true);
    expect(ok({ start_url: '/' })).toBe(false);
    expect(ok({ start_url: 'https://evil.example.org/' })).toBe(false);
    expect(ok({ scope: '/' })).toBe(false);
    expect(ok({ display: 'browser' })).toBe(false);
    expect(ok({ name: '' })).toBe(false);
    expect(ok({ theme_color: 'blue' })).toBe(false);
    expect(ok({ extra: 1 })).toBe(false);
    expect(ok({ icons: m.icons.filter((i) => i.sizes !== '192x192') })).toBe(false);
    expect(ok({ icons: m.icons.filter((i) => i.purpose !== 'maskable') })).toBe(false);
    expect(ok({ icons: [{ ...m.icons[0], src: '/icon.png' }, ...m.icons.slice(1)] })).toBe(false);
    expect(ok({ shortcuts: [{ ...m.shortcuts[0], url: './../fuera' }] })).toBe(false);
    expect(ok({ shortcuts: [{ ...m.shortcuts[0], url: './home' }] })).toBe(false);
  });
  it('comprueba que los iconos existen en el sitio', () => {
    const dir = fakeWeb();
    expect(validateManifest(m, dir)).toEqual([]);
    expect(validateManifest(m, tmp()).join()).toContain('./icon-192.png');
    expect(validateManifest({ name: 'x' }, dir).length).toBeGreaterThan(0);
  });
});

describe('cabecera de la página', () => {
  it('enlaza el manifiesto con ruta relativa y sustituye el color de la barra', () => {
    const html = injectHead('<html><head><meta name="theme-color" content="#135ced"><title>x</title></head><body></body></html>', 'Equipo "A"', 'Equipo');
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest" crossorigin="use-credentials" />');
    expect(html.match(/name="theme-color"/g)).toHaveLength(2);
    expect(html).not.toContain('#135ced');
    expect(html).toContain('media="(prefers-color-scheme: dark)"');
    expect(html).toContain('content="Equipo &quot;A&quot;"');
    expect(html).toContain('apple-mobile-web-app-capable');
  });
  it('no duplica nada si se aplica dos veces y exige </head>', () => {
    const once = injectHead('<html><head></head></html>', 'n', 's');
    const twice = injectHead(once, 'n', 's');
    expect(twice.match(/rel="manifest"/g)).toHaveLength(1);
    expect(twice.match(/theme-color/g)).toHaveLength(2);
    expect(() => injectHead('<html></html>', 'n', 's')).toThrow(/head/);
  });
  it('la política de seguridad deja cargar el worker y el manifiesto solo desde el propio sitio', () => {
    const csp = buildCsp();
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("manifest-src 'self'");
    expect(csp).not.toContain('unsafe-eval');
  });
});

describe('esqueleto y service worker', () => {
  it('lista solo archivos estáticos y nunca datos, claves ni la configuración del servidor', () => {
    const dir = fakeWeb();
    mkdirSync(join(dir, 'data/people'), { recursive: true });
    for (const f of ['data/config.json', 'data/index.json', 'data/people/a.enc', 'data/people/b.json', '_headers', 'CNAME', '.nojekyll', 'claves.json']) writeFileSync(join(dir, f), 'x');
    const files = shellFiles(dir);
    expect(files).toContain('index.html'); expect(files).toContain('offline.html'); expect(files).toContain('assets/index-AbC123.js'); expect(files).toContain('icon-512.png');
    for (const f of files) expect(f, f).not.toMatch(/^data\/|\.enc$|\.json$|^_headers|CNAME|nojekyll|^sw\.js$/);
    expect(files).toEqual([...files].sort());
  });
  it('la versión cambia con el contenido y solo con él', () => {
    const dir = fakeWeb();
    const files = shellFiles(dir);
    const v1 = versionOf(dir, files);
    expect(v1).toMatch(/^[0-9a-f]{12}$/);
    expect(versionOf(dir, files)).toBe(v1);
    writeFileSync(join(dir, 'assets/index-AbC123.js'), 'otro contenido');
    expect(versionOf(dir, files)).not.toBe(v1);
  });
  it('completa el worker y rechaza uno sin marcador', () => {
    const src = 'const a="__GW_BUILD__";f(a)';
    const out = fillWorker(src, { version: 'abc', files: ['index.html', 'assets/a"b.js'] });
    expect(out).not.toContain('__GW_BUILD__');
    const lit = /const a=(".*");f/.exec(out)?.[1] as string;
    expect(JSON.parse(JSON.parse(lit))).toEqual({ version: 'abc', files: ['index.html', 'assets/a"b.js'] });
    expect(() => fillWorker('nada', { version: 'a', files: [] })).toThrow(/marcador/);
    expect(fillWorker("x='__GW_BUILD__'", { version: 'a', files: [] })).not.toContain('__GW_BUILD__');
  });
  it('prepara y termina un sitio: manifiesto, enlace, lista y versión', () => {
    const dir = fakeWeb();
    const r = preparePwa(dir, { title: 'Equipo', languages: ['es'] });
    expect(r.applied).toBe(true);
    expect(JSON.parse(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8')).name).toBe('Equipo');
    expect(readFileSync(join(dir, 'index.html'), 'utf8')).toContain('rel="manifest"');
    const b = finishPwa(dir);
    expect(b?.files).toEqual(expect.arrayContaining(['index.html', 'manifest.webmanifest', 'offline.html']));
    const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
    expect(sw).not.toContain('__GW_BUILD__');
    expect(sw).toContain(b?.version as string);
  });
  it('sin la web en la salida (solo datos) no hace nada', () => {
    const dir = tmp();
    expect(preparePwa(dir, { title: 'x', languages: [] }).applied).toBe(false);
    expect(finishPwa(dir)).toBeNull();
    expect(existsSync(join(dir, 'manifest.webmanifest'))).toBe(false);
  });
});

describe('sitio completo', () => {
  function sw(out: string): { version: string; files: string[] } {
    const src = readFileSync(join(out, 'sw.js'), 'utf8');
    const lit = /"(\{\\"version\\":.*?\})"/.exec(src)?.[1] as string;
    return JSON.parse(JSON.parse(`"${lit}"`));
  }
  it('la demostración lleva manifiesto, worker y página sin conexión, todo bajo la misma política', async () => {
    const out = tmp(); const web = fakeWeb();
    await buildDemo({ out, webDir: web, now, title: 'Demo equipo', log: () => {} });
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest" crossorigin="use-credentials" />');
    expect(html.match(/Content-Security-Policy/g)).toHaveLength(1);
    expect(html).toContain("worker-src 'self'");
    expect(readFileSync(join(out, 'offline.html'), 'utf8').match(/Content-Security-Policy/g)).toHaveLength(1);
    expect(validateManifest(JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8')), out)).toEqual([]);
    const b = sw(out);
    expect(b.files).toContain('index.html');
    expect(b.files.some((f) => f.startsWith('data/'))).toBe(false);
    expect(readFileSync(join(out, '_headers'), 'utf8')).toContain('/sw.js\n  Cache-Control: no-cache');
  });
  it('una instancia cifrada nunca guarda los archivos .enc ni los datos', async () => {
    const dir = tmp();
    const env = { ...process.env, GIT_AUTHOR_NAME: 'Ana Dev', GIT_AUTHOR_EMAIL: 'ana@x.io', GIT_COMMITTER_NAME: 'Ana Dev', GIT_COMMITTER_EMAIL: 'ana@x.io' };
    execFileSync('git', ['init', '-q', '-b', 'main', dir]);
    writeFileSync(join(dir, 'a.ts'), 'export const a = 1;\n');
    execFileSync('git', ['-C', dir, 'add', '-A']);
    execFileSync('git', ['-C', dir, 'commit', '-q', '-m', 'feat: a'], { env: { ...env, GIT_AUTHOR_DATE: '2026-03-10T22:30:00+00:00', GIT_COMMITTER_DATE: '2026-03-10T22:30:00+00:00' } });
    const out = tmp(); const cfgDir = tmp(); const web = fakeWeb();
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(cfg, `title: Interno\nencrypt: true\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: list\nsources:\n  - type: git\n    path: ${JSON.stringify(dir)}\npeople:\n  - id: ana\n    name: Ana Dev\n    accounts: [{ platform: github, login: ana-dev }]\n    aliases: ["email:ana@x.io"]\n`);
    // Sin red: el identificador de la cuenta lo da un proveedor simulado.
    const users = (async () => new Response('{"id":1}')) as typeof fetch;
    await buildFromConfig(cfg, { out, webDir: web, keysOut: join(cfgDir, 'keys.json'), now, log: () => {}, env: { WRAPPED_MASTER_KEY: 'A'.repeat(43) }, fetch: users });
    expect(readdirSync(join(out, 'data/people')).some((f) => f.endsWith('.enc'))).toBe(true);
    const b = sw(out);
    expect(b.files.filter((f) => /^data\/|\.enc$/.test(f))).toEqual([]);
    expect(readFileSync(join(out, 'sw.js'), 'utf8')).not.toMatch(/\.enc/);
    expect(readFileSync(join(out, 'manifest.webmanifest'), 'utf8')).toContain('"name": "Interno"');
  });
});
