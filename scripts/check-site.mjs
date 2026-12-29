#!/usr/bin/env node
// Comprueba que un sitio generado cumple su política de seguridad de contenido: node scripts/check-site.mjs <carpeta>
// No necesita dependencias. La integración continua lo ejecuta sobre el sitio de demostración.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-demo';
const errors = [];
const fail = (m) => errors.push(m);

const html = readFileSync(join(dir, 'index.html'), 'utf8');
const metas = [...html.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi)];
if (metas.length !== 1) fail(`index.html debe tener exactamente una política CSP (tiene ${metas.length})`);
const csp = /content\s*=\s*"([^"]*)"/i.exec(metas[0]?.[0] ?? '')?.[1] ?? '';
const dirs = new Map(csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => [d.split(/\s+/)[0], d.split(/\s+/).slice(1)]));
const want = (name, value) => { const v = dirs.get(name); if (!v || v.join(' ') !== value) fail(`${name} debe ser «${value}» y es «${v?.join(' ') ?? 'ausente'}»`); };
want('default-src', "'self'"); want('object-src', "'none'"); want('base-uri', "'none'"); want('form-action', "'none'");
for (const [name, values] of dirs) {
  for (const v of values) {
    if (v === "'unsafe-eval'") fail(`${name} permite unsafe-eval`);
    if (v === '*' || v === 'https:' || v === 'http:' || /^https?:\/\/\*$/.test(v)) fail(`${name} permite ${v}`);
    if (v === "'unsafe-inline'" && name !== 'style-src-attr') fail(`${name} permite unsafe-inline`);
  }
}
if (!/<meta\b[^>]*name\s*=\s*["']referrer["'][^>]*content\s*=\s*["']no-referrer["']/i.test(html)) fail('falta <meta name="referrer" content="no-referrer">');

for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script[^>]*>/gi)) {
  const src = /\ssrc\s*=\s*["']([^"']+)/i.exec(m[1])?.[1];
  if (src === undefined) { if (m[2].trim()) fail('hay un script en línea'); } else if (/^(?:[a-z]+:)?\/\//i.test(src)) fail(`script remoto: ${src}`);
}
for (const m of html.matchAll(/<(?:link|img|iframe|source|video|audio)\b[^>]*\s(?:href|src)\s*=\s*["']([^"']+)/gi)) if (/^(?:[a-z]+:)?\/\//i.test(m[1])) fail(`recurso remoto: ${m[1]}`);
if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) fail('hay manejadores de eventos en línea');

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(dir)) {
  if (f.endsWith('.css')) { const css = readFileSync(f, 'utf8'); if (/@import\s+(?:url\()?["']?(?:https?:)?\/\//i.test(css) || /url\(\s*["']?(?:https?:)?\/\//i.test(css)) fail(`${f} carga un recurso remoto`); }
  if (f.endsWith('.js')) { const js = readFileSync(f, 'utf8'); if (/(?<![\w.$])eval\s*\(|new\s+Function\s*\(/.test(js)) fail(`${f} usa eval o new Function`); }
}
want('worker-src', "'self'"); want('manifest-src', "'self'");

// La web como app: manifiesto enlazado con ruta relativa y válido, y un service worker que solo guarda el esqueleto estático.
if (!/<link\b[^>]*\srel\s*=\s*["']manifest["'][^>]*\shref\s*=\s*["']\.\/manifest\.webmanifest["']/i.test(html)) fail('index.html debe enlazar ./manifest.webmanifest con una ruta relativa');
const manifestFile = join(dir, 'manifest.webmanifest');
if (!existsSync(manifestFile)) fail('falta manifest.webmanifest');
else {
  let m = {};
  try { m = JSON.parse(readFileSync(manifestFile, 'utf8')); } catch { fail('manifest.webmanifest no es JSON'); }
  for (const k of ['name', 'short_name', 'lang', 'theme_color', 'background_color']) if (typeof m[k] !== 'string' || !m[k]) fail(`el manifiesto no tiene ${k}`);
  if (m.start_url !== './' || m.scope !== './') fail('el manifiesto debe usar start_url y scope relativos (./)');
  if (!['standalone', 'minimal-ui', 'fullscreen'].includes(m.display)) fail('el manifiesto debe mostrarse como app (display)');
  const urls = [...(m.icons ?? []).map((i) => i.src), ...(m.shortcuts ?? []).flatMap((s) => [s.url, ...(s.icons ?? []).map((i) => i.src)])];
  for (const u of urls) {
    if (typeof u !== 'string' || !u.startsWith('./')) fail(`el manifiesto usa una dirección no relativa: ${u}`);
    else if (!existsSync(join(dir, u.split('#')[0]))) fail(`el manifiesto apunta a un archivo que no existe: ${u}`);
  }
  if (!(m.icons ?? []).some((i) => i.purpose === 'maskable') || !(m.icons ?? []).some((i) => i.sizes === '192x192') || !(m.icons ?? []).some((i) => i.sizes === '512x512')) fail('el manifiesto necesita iconos de 192, 512 y maskable');
}
const swFile = join(dir, 'sw.js');
if (!existsSync(swFile)) fail('falta sw.js');
else {
  const sw = readFileSync(swFile, 'utf8');
  if (sw.includes('__GW_BUILD__')) fail('sw.js conserva el marcador sin completar');
  const lit = /"(\{\\"version\\":\\"[\w.-]+\\",\\"files\\":\[[^\]]*\]\})"/.exec(sw)?.[1];
  if (!lit) fail('sw.js no lleva la lista de archivos del esqueleto');
  else {
    const files = JSON.parse(JSON.parse(`"${lit}"`)).files;
    for (const need of ['index.html', 'offline.html']) if (!files.includes(need)) fail(`sw.js no guarda ${need}`);
    for (const f of files) {
      if (/^data\/|\.enc$|\.json$/i.test(f)) fail(`sw.js guardaría un archivo de datos: ${f}`);
      if (!existsSync(join(dir, f))) fail(`sw.js guarda un archivo que no existe: ${f}`);
    }
  }
  if (/\bimportScripts\b|\bimport\s*\(|^\s*import\s/m.test(sw)) fail('sw.js no debe importar otros scripts');
}
if (existsSync(join(dir, 'offline.html'))) {
  const off = readFileSync(join(dir, 'offline.html'), 'utf8');
  if ([...off.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi)].length !== 1) fail('offline.html debe tener exactamente una política CSP');
  if (/<script\b[^>]*>[^<]+<\/script>/i.test(off)) fail('offline.html tiene un script en línea');
}
if (!existsSync(join(dir, '_headers'))) fail('falta el archivo _headers');
else if (!/frame-ancestors 'none'/.test(readFileSync(join(dir, '_headers'), 'utf8'))) fail('_headers debe incluir frame-ancestors');

if (errors.length) { console.error(`El sitio ${dir} no cumple la política de seguridad:\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log(`sitio ${dir}: política de seguridad comprobada`);
