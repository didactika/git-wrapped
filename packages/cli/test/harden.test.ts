import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseConfig } from '@git-wrapped/core';
import { assertNoSecrets, buildCsp, connectOrigins, hardenHtml, hardenSite, headersFile, isInside, normalizeOrigin, readLimited, resolveInside } from '../src/harden';
import { buildDemo, buildFromConfig, writeSite } from '../src/pipeline';
import { finishPwa, hardenOffline, preparePwa } from '../src/pwa';
import { fakeWeb } from './site-fixture';

const now = new Date('2026-12-28T10:00:00Z');
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-sec-'));

const directive = (csp: string, name: string) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? '';

/** Página como la deja Vite, más lo que el código fuente de la web trae para el desarrollo. */
const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="referrer" content="origin" />
    <meta http-equiv="Content-Security-Policy" content="default-src *; script-src 'unsafe-inline' 'unsafe-eval'; connect-src https://*" />
    <title>x</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter" />
    <script type="module" crossorigin src="./assets/index-abc.js"></script>
    <link rel="stylesheet" crossorigin href="./assets/index-abc.css">
  </head>
  <body><div id="app"></div></body>
</html>`;

describe('política de seguridad de contenido', () => {
  it('es estricta por defecto', () => {
    const csp = buildCsp();
    expect(directive(csp, 'default-src')).toBe("default-src 'self'");
    expect(directive(csp, 'script-src')).toBe("script-src 'self'");
    expect(directive(csp, 'style-src')).toBe("style-src 'self'");
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://api.github.com");
    expect(directive(csp, 'font-src')).toBe("font-src 'self'");
    for (const d of ['object-src', 'base-uri', 'form-action', 'frame-src', 'media-src']) expect(directive(csp, d)).toBe(`${d} 'none'`);
    expect(csp).not.toMatch(/unsafe-eval|\*|https:(?!\/\/)/);
    expect(csp).not.toContain('frame-ancestors'); // solo vale como cabecera
    expect(buildCsp({ header: true })).toContain("frame-ancestors 'none'");
  });
  it('acepta orígenes de conexión y los normaliza, pero nunca un comodín total ni http', () => {
    expect(directive(buildCsp({ connect: ['auth.example.org', 'https://keys.example.org/path?x=1', 'https://api.github.com'] }), 'connect-src'))
      .toBe("connect-src 'self' https://api.github.com https://auth.example.org https://keys.example.org");
    expect(normalizeOrigin('https://*.example.org')).toBe('https://*.example.org');
    for (const bad of ['*', 'https:', 'https://*', 'http://x.org', '', 'javascript:alert(1)', 'https://a b']) expect(() => normalizeOrigin(bad), bad).toThrow();
    expect(directive(buildCsp({ styleInline: true }), 'style-src')).toBe("style-src 'self' 'unsafe-inline'");
  });
  it('deriva los orígenes de conexión de la sección auth, si existe', () => {
    expect(connectOrigins({})).toEqual([]);
    expect(connectOrigins(parseConfig('title: x'))).toEqual([]);
    const more = parseConfig([
      'auth:',
      '  providers:',
      '    - { type: gitea, host: git.example.com, client_id: a }',
      '    - { type: codeberg, client_id: b }',
      '    - { type: bitbucket, client_id: c, proxy: "https://auth.example.org" }',
      '    - { type: azure-devops, client_id: d }',
      '    - { type: forgejo, host: hidden.example.com, client_id: e, visible: false }',
    ].join('\n'));
    expect(connectOrigins(more).sort()).toEqual(['https://api.bitbucket.org', 'https://auth.example.org', 'https://codeberg.org', 'https://git.example.com', 'https://login.microsoftonline.com']);
    const cfg = { auth: { key_proxy: 'https://keys.example.org/', github: { client_id: 'a', proxy: 'https://gh.example.org/auth' }, gitlab: [{ host: 'gitlab.example.com', client_id: 'b' }],
      providers: [{ type: 'gitlab', client_id: 'c' }, { type: 'gitlab', host: 'hidden.example.com', visible: false, client_id: 'd' }, { type: 'github', proxy: 'https://gh2.example.org', client_id: 'e' }] } };
    expect(connectOrigins(cfg).sort()).toEqual(['https://gh.example.org', 'https://gh2.example.org', 'https://gitlab.com', 'https://gitlab.example.com', 'https://keys.example.org']);
  });
});

describe('index.html generado', () => {
  it('sustituye cualquier política anterior y quita lo remoto', () => {
    const r = hardenHtml(PAGE);
    expect(r.html.match(/Content-Security-Policy/gi)).toHaveLength(1);
    expect(r.html).not.toContain('unsafe-eval');
    expect(r.html).not.toContain('fonts.googleapis.com');
    expect(r.removed).toEqual(['https://fonts.googleapis.com', 'https://fonts.googleapis.com/css2?family=Inter']);
    expect(r.html).toContain('src="./assets/index-abc.js"');
    expect(r.html).toContain('href="./assets/index-abc.css"');
    expect(r.html.match(/name="referrer" content="no-referrer"/g)).toHaveLength(1);
    expect(r.html.indexOf('Content-Security-Policy')).toBeLessThan(r.html.indexOf('<script'));
    expect(r.html.indexOf('charset')).toBeLessThan(r.html.indexOf('Content-Security-Policy'));
  });
  it('un script en línea se autoriza por su hash, no con unsafe-inline', () => {
    const body = 'window.__x = 1;';
    const r = hardenHtml(PAGE.replace('</head>', `<script>${body}</script><style>a{color:red}</style></head>`));
    expect(directive(r.csp, 'script-src')).toBe(`script-src 'self' 'sha256-${createHash('sha256').update(body).digest('base64')}'`);
    expect(directive(r.csp, 'style-src')).toContain("'sha256-");
    expect(directive(r.csp, 'script-src')).not.toContain('unsafe-inline');
  });
  it('rechaza lo que la política bloquearía: script remoto, manejadores en línea, javascript: y recursos remotos', () => {
    expect(() => hardenHtml(PAGE.replace('./assets/index-abc.js', 'https://cdn.example/x.js'))).toThrow(/script remoto/);
    expect(() => hardenHtml(PAGE.replace('./assets/index-abc.js', '//cdn.example/x.js'))).toThrow(/script remoto/);
    expect(() => hardenHtml(PAGE.replace('<div id="app">', '<div id="app" onclick="x()">'))).toThrow(/manejador/);
    expect(() => hardenHtml(PAGE.replace('<div id="app">', '<a href="javascript:alert(1)">'))).toThrow(/javascript/);
    expect(() => hardenHtml(PAGE.replace('<div id="app">', '<img src="https://t.example/p.gif">'))).toThrow(/remoto/);
    expect(() => hardenHtml('<p>sin cabecera</p>')).toThrow(/head/);
  });
  it('el HTML de partida de la web se endurece sin errores y queda sin recursos remotos', () => {
    const src = readFileSync(fileURLToPath(new URL('../../web/index.html', import.meta.url)), 'utf8');
    const r = hardenHtml(src);
    expect(r.html).not.toMatch(/(?:src|href)\s*=\s*["']https?:/);
    expect(directive(r.csp, 'script-src')).toBe("script-src 'self'");
  });
  it('hardenSite escribe index.html y _headers, y avisa de recursos remotos en las hojas de estilo', () => {
    const out = tmp(); mkdirSync(join(out, 'assets'));
    writeFileSync(join(out, 'index.html'), PAGE);
    writeFileSync(join(out, 'assets', 'a.css'), '@font-face{src:url(https://fonts.gstatic.com/x.woff2)}');
    const r = hardenSite(out, { connect: ['https://auth.example.org'] });
    expect(r.applied).toBe(true);
    expect(r.warnings.join('\n')).toMatch(/a\.css/);
    const h = readFileSync(join(out, '_headers'), 'utf8');
    for (const k of ['Content-Security-Policy', "frame-ancestors 'none'", 'Referrer-Policy: no-referrer', 'Permissions-Policy: ', 'X-Content-Type-Options: nosniff', 'https://auth.example.org']) expect(h).toContain(k);
    expect(h).toBe(headersFile({ connect: ['https://auth.example.org'] }));
    expect(hardenSite(tmp()).applied).toBe(false);
  });
});

describe('rutas y tamaños', () => {
  it('las rutas de reglas y de módulos no salen del directorio de la configuración ni del de trabajo', () => {
    const base = tmp();
    expect(resolveInside(base, 'rules.yml')).toBe(join(base, 'rules.yml'));
    expect(() => resolveInside(base, '../../../../etc/passwd', [base])).toThrow(/fuera/);
    expect(() => resolveInside(base, process.platform === 'win32' ? 'C:\\Windows\\win.ini' : '/etc/passwd', [base])).toThrow(/fuera/);
    expect(isInside(join(base, 'a', 'b'), base)).toBe(true);
    expect(isInside(base + '-otro', base)).toBe(false);
    expect(isInside(join(base, '..data', 'x'), base)).toBe(true);
    expect(isInside(join(base, '..'), base)).toBe(false);
    expect(isInside(join(base, '..', 'x'), base)).toBe(false);
  });
  it('limita el tamaño de los archivos leídos', () => {
    const f = join(tmp(), 'big.txt'); writeFileSync(f, 'x'.repeat(100));
    expect(readLimited(f, 100)).toHaveLength(100);
    expect(() => readLimited(f, 99, 'El archivo de prueba')).toThrow(/máximo/);
  });
  it('detecta un secreto escrito en la salida sin repetirlo en el mensaje', () => {
    const d = tmp(); mkdirSync(join(d, 'data')); const secret = 'ghp_' + 'Q'.repeat(30);
    writeFileSync(join(d, 'data', 'x.json'), '{"ok":1}');
    expect(() => assertNoSecrets(d, [secret, 'corto'])).not.toThrow();
    writeFileSync(join(d, 'data', 'y.json'), `{"t":"${Buffer.from(secret).toString('base64')}"}`);
    const err = (() => { try { assertNoSecrets(d, [secret]); } catch (e) { return e as Error; } })();
    expect(err?.message).toMatch(/y\.json/);
    expect(err?.message).not.toContain(secret);
  });
});

describe('sitio completo', () => {
  const web = () => { const w = tmp(); writeFileSync(join(w, 'index.html'), PAGE); return w; };
  it('un sitio de demostración lleva la política en el HTML y en _headers', async () => {
    const out = tmp();
    await buildDemo({ out, webDir: web(), now, log: () => {} });
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toContain("script-src 'self';");
    expect(html).not.toContain('googleapis');
    expect(existsSync(join(out, '_headers'))).toBe(true);
  });
  it('el id de una persona no puede escribir fuera de data/people', async () => {
    const cfg = parseConfig('demo: true');
    const ev = (await import('@git-wrapped/core')).emptyEvents();
    ev.commits.push({ repo: 'r', sha: 'a', date: '2026-02-01T10:00:00Z', additions: 1, deletions: 0, files: 1, message: 'm', langs: {}, merge: false });
    const out = tmp();
    const mk = (id: string) => ({ person: { id, name: 'X', accounts: [] }, events: ev, sources: [] as string[] });
    await expect(writeSite({ cfg, assembled: [mk('../../escape')], out, now, env: {}, log: () => {}, webDir: web() })).rejects.toThrow(/Identificador/);
    await expect(writeSite({ cfg, assembled: [mk('a'), mk('A')], out: tmp(), now, env: {}, log: () => {}, webDir: web() })).rejects.toThrow(/repetido/);
    expect(existsSync(join(out, '..', 'escape.json'))).toBe(false);
  });
  it('el archivo de claves y la caché no pueden quedar dentro del sitio', async () => {
    const out = tmp(); const cfg = parseConfig('encrypt: true\ndemo: true');
    await expect(writeSite({ cfg, assembled: [], out, now, env: {}, log: () => {}, keysOut: join(out, 'keys.json'), webDir: web() })).rejects.toThrow(/dentro del sitio/);
    const dir = tmp(); const f = join(dir, 'wrapped.yml'); writeFileSync(f, 'people_mode: list\n');
    await expect(buildFromConfig(f, { out, cache: join(out, '.wrapped', 'd.json'), now, log: () => {}, env: {} })).rejects.toThrow(/dentro del sitio/);
  });
  it('una clave maestra corta o mal formada se rechaza sin mostrarla', async () => {
    const cfg = parseConfig('encrypt: true');
    for (const bad of ['corta', Buffer.alloc(16).toString('base64url'), '***'.repeat(20)]) {
      const err = await writeSite({ cfg, assembled: [], out: tmp(), now, env: { WRAPPED_MASTER_KEY: bad }, log: () => {}, webDir: web() }).catch((e: Error) => e);
      expect((err as Error).message).toMatch(/WRAPPED_MASTER_KEY/);
      expect((err as Error).message).not.toContain(bad);
    }
  });
  it('un token que acaba en los datos detiene la publicación', async () => {
    const token = 'ghp_' + 'T'.repeat(30);
    const cfg = parseConfig('demo: true');
    const out = tmp();
    const ev = (await import('@git-wrapped/core')).emptyEvents();
    ev.commits.push({ repo: 'r', sha: 'a', date: '2026-02-01T10:00:00Z', additions: 1, deletions: 0, files: 1, message: 'm', langs: {}, merge: false });
    // el nombre de una persona (dato de la fuente) contiene el token del entorno
    const a = { person: { id: 'ana', name: `Ana ${token}`, accounts: [] }, events: ev, sources: [] as string[] };
    await expect(writeSite({ cfg, assembled: [a], out, now, env: { GITHUB_TOKEN: token }, log: () => {}, webDir: web() })).rejects.toThrow(/secreto/);
  });
  it('en modo cifrado, ni la clave maestra ni las personales aparecen en la salida', async () => {
    const out = tmp(); const keys = join(tmp(), 'keys.json'); const cfgDir = tmp();
    const repo = tmp();
    const g = { ...process.env, GIT_AUTHOR_NAME: 'Ana', GIT_AUTHOR_EMAIL: 'ana@x.io', GIT_COMMITTER_NAME: 'Ana', GIT_COMMITTER_EMAIL: 'ana@x.io' };
    execFileSync('git', ['init', '-q', '-b', 'main', repo]);
    writeFileSync(join(repo, 'a.ts'), 'export const a = 1;\n');
    execFileSync('git', ['-C', repo, 'add', '-A']);
    execFileSync('git', ['-C', repo, 'commit', '-q', '-m', 'feat: a'], { env: { ...g, GIT_AUTHOR_DATE: '2026-02-01T10:00:00+00:00', GIT_COMMITTER_DATE: '2026-02-01T10:00:00+00:00' } });
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(cfg, `encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: list\nsources:\n  - type: git\n    path: ${JSON.stringify(repo)}\npeople:\n  - id: ana\n    name: Ana\n    accounts: [{ platform: github, login: ana }]\n    aliases: ["email:ana@x.io"]\n`);
    const master = 'M'.repeat(43);
    await buildFromConfig(cfg, { out, keysOut: keys, now, log: () => {}, env: { WRAPPED_MASTER_KEY: master }, webDir: web(), fetch: users });
    const k = JSON.parse(readFileSync(keys, 'utf8')) as { people: Record<string, { key: string }> };
    const all: string[] = [];
    const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else all.push(readFileSync(p, 'latin1')); } };
    walk(out);
    expect(all.length).toBeGreaterThan(3);
    for (const text of all) { expect(text).not.toContain(master); expect(text).not.toContain((k.people.ana as { key: string }).key); expect(text).not.toContain('ana@x.io'); }
  });
});

// El identificador de las cuentas se pide al proveedor: aquí responde uno simulado, para que la prueba no dependa de la red.
const users = (async () => new Response('{"id":1}')) as typeof fetch;

describe('privacidad del sitio público', () => {
  it('ningún correo llega al sitio, ni con todas las personas colaboradoras de un repositorio local', async () => {
    const repo = tmp(); const out = tmp(); const cfgDir = tmp();
    const g = { ...process.env, GIT_AUTHOR_NAME: 'Ana Dev', GIT_AUTHOR_EMAIL: 'ana.secreta@x.io', GIT_COMMITTER_NAME: 'Ana Dev', GIT_COMMITTER_EMAIL: 'ana.secreta@x.io' };
    execFileSync('git', ['init', '-q', '-b', 'main', repo]);
    for (let i = 0; i < 3; i++) {
      writeFileSync(join(repo, `f${i}.ts`), `export const a = ${i};\n`);
      execFileSync('git', ['-C', repo, 'add', '-A']);
      execFileSync('git', ['-C', repo, 'commit', '-q', '-m', `feat: ${i}\n\nCo-authored-by: Luis <luis.secreto@x.io>`], { env: { ...g, GIT_AUTHOR_DATE: `2026-0${i + 1}-10T10:00:00+00:00`, GIT_COMMITTER_DATE: `2026-0${i + 1}-10T10:00:00+00:00` } });
    }
    const cfg = join(cfgDir, 'wrapped.yml');
    writeFileSync(cfg, `period: { mode: calendar-year, year: 2026 }\nsources:\n  - type: git\n    path: ${JSON.stringify(repo)}\n`);
    await buildFromConfig(cfg, { out, now, log: () => {}, env: {}, webDir: (() => { const w = tmp(); writeFileSync(join(w, 'index.html'), PAGE); return w; })() });
    const files: string[] = [];
    const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } };
    walk(out);
    expect(files.some((f) => f.includes('people'))).toBe(true);
    for (const f of files) { const text = readFileSync(f, 'utf8'); expect(text, f).not.toMatch(/secret[ao]@|@x\.io/); }
    const index = JSON.parse(readFileSync(join(out, 'data/index.json'), 'utf8')) as { id: string; name: string; login?: string }[];
    expect(index[0]?.name).toBe('Ana Dev');
    expect(index[0]?.login).toBe('ana.secreta');
  });
});

describe('comprobación del sitio en integración continua', () => {
  const script = fileURLToPath(new URL('../../../scripts/check-site.mjs', import.meta.url));
  const run = (dir: string) => { try { execFileSync(process.execPath, [script, dir], { stdio: 'pipe' }); return ''; } catch (e) { return String((e as { stderr: Buffer }).stderr); } };
  it('acepta un sitio endurecido y rechaza uno sin política o con scripts en línea', () => {
    const ok = fakeWeb(); writeFileSync(join(ok, 'index.html'), PAGE); preparePwa(ok, { title: 'x', languages: ['en'] }); hardenSite(ok); hardenOffline(ok, {}); finishPwa(ok);
    expect(run(ok)).toBe('');
    const bare = tmp(); writeFileSync(join(bare, 'index.html'), PAGE.replace(/<meta http-equiv[^>]*>/, '')); writeFileSync(join(bare, '_headers'), '');
    expect(run(bare)).toMatch(/política CSP/);
    const inline = tmp(); writeFileSync(join(inline, 'index.html'), PAGE.replace('</head>', '<script>x()</script></head>')); hardenSite(inline);
    expect(run(inline)).toMatch(/script en línea/);
  });
});
