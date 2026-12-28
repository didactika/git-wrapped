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
if (!existsSync(join(dir, '_headers'))) fail('falta el archivo _headers');
else if (!/frame-ancestors 'none'/.test(readFileSync(join(dir, '_headers'), 'utf8'))) fail('_headers debe incluir frame-ancestors');

if (errors.length) { console.error(`El sitio ${dir} no cumple la política de seguridad:\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log(`sitio ${dir}: política de seguridad comprobada`);
