#!/usr/bin/env node
// Checks that a generated site meets its Content Security Policy: node scripts/checks/check-site.ts <folder>
// No dependencies. Continuous integration runs it on the demo site.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-demo';
const errors: string[] = [];
const fail = (m: string) => errors.push(m);

const html = readFileSync(join(dir, 'index.html'), 'utf8');
const metas = [...html.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi)];
if (metas.length !== 1) fail(`index.html must have exactly one CSP policy (it has ${metas.length})`);
const csp = /content\s*=\s*"([^"]*)"/i.exec(metas[0]?.[0] ?? '')?.[1] ?? '';
const dirs = new Map(
  csp
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => [d.split(/\s+/)[0], d.split(/\s+/).slice(1)]),
);
const want = (name: string, value: string) => {
  const v = dirs.get(name);
  if (!v || v.join(' ') !== value) fail(`${name} must be “${value}” and is “${v?.join(' ') ?? 'absent'}”`);
};
want('default-src', "'self'");
want('object-src', "'none'");
want('base-uri', "'none'");
want('form-action', "'none'");
for (const [name, values] of dirs) {
  for (const v of values) {
    if (v === "'unsafe-eval'") fail(`${name} allows unsafe-eval`);
    if (v === '*' || v === 'https:' || v === 'http:' || /^https?:\/\/\*$/.test(v)) fail(`${name} allows ${v}`);
    if (v === "'unsafe-inline'" && name !== 'style-src-attr') fail(`${name} allows unsafe-inline`);
  }
}
if (!/<meta\b[^>]*name\s*=\s*["']referrer["'][^>]*content\s*=\s*["']no-referrer["']/i.test(html))
  fail('<meta name="referrer" content="no-referrer"> is missing');

for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script[^>]*>/gi)) {
  const src = /\ssrc\s*=\s*["']([^"']+)/i.exec(m[1])?.[1];
  if (src === undefined) {
    if (m[2].trim()) fail('there is an inline script');
  } else if (/^(?:[a-z]+:)?\/\//i.test(src)) fail(`remote script: ${src}`);
}
for (const m of html.matchAll(/<(?:link|img|iframe|source|video|audio)\b[^>]*\s(?:href|src)\s*=\s*["']([^"']+)/gi))
  if (/^(?:[a-z]+:)?\/\//i.test(m[1])) fail(`remote resource: ${m[1]}`);
if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) fail('there are inline event handlers');

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
for (const f of walk(dir)) {
  if (f.endsWith('.css')) {
    const css = readFileSync(f, 'utf8');
    if (/@import\s+(?:url\()?["']?(?:https?:)?\/\//i.test(css) || /url\(\s*["']?(?:https?:)?\/\//i.test(css))
      fail(`${f} loads a remote resource`);
  }
  if (f.endsWith('.js')) {
    const js = readFileSync(f, 'utf8');
    if (/(?<![\w.$])eval\s*\(|new\s+Function\s*\(/.test(js)) fail(`${f} uses eval or new Function`);
  }
}
want('worker-src', "'self'");
want('manifest-src', "'self'");

// The web as an app: a valid manifest linked with a relative path, and a service worker that only keeps the static shell.
if (!/<link\b[^>]*\srel\s*=\s*["']manifest["'][^>]*\shref\s*=\s*["']\.\/manifest\.webmanifest["']/i.test(html))
  fail('index.html must link ./manifest.webmanifest with a relative path');
interface Icon {
  src: string;
  sizes?: string;
  purpose?: string;
}
interface Manifest {
  name?: string;
  short_name?: string;
  lang?: string;
  theme_color?: string;
  background_color?: string;
  start_url?: string;
  scope?: string;
  display?: string;
  icons?: Icon[];
  shortcuts?: { url: string; icons?: Icon[] }[];
}

const manifestFile = join(dir, 'manifest.webmanifest');
if (!existsSync(manifestFile)) fail('manifest.webmanifest is missing');
else {
  let m: Manifest = {};
  try {
    m = JSON.parse(readFileSync(manifestFile, 'utf8'));
  } catch {
    fail('manifest.webmanifest is not JSON');
  }
  for (const k of ['name', 'short_name', 'lang', 'theme_color', 'background_color'] as const)
    if (typeof m[k] !== 'string' || !m[k]) fail(`the manifest has no ${k}`);
  if (m.start_url !== './' || m.scope !== './') fail('the manifest must use a relative start_url and scope (./)');
  if (!['standalone', 'minimal-ui', 'fullscreen'].includes(m.display ?? ''))
    fail('the manifest must display as an app (display)');
  const urls = [
    ...(m.icons ?? []).map((i) => i.src),
    ...(m.shortcuts ?? []).flatMap((s) => [s.url, ...(s.icons ?? []).map((i) => i.src)]),
  ];
  for (const u of urls) {
    if (typeof u !== 'string' || !u.startsWith('./')) fail(`the manifest uses an address that is not relative: ${u}`);
    else if (!existsSync(join(dir, u.split('#')[0]))) fail(`the manifest points to a file that does not exist: ${u}`);
  }
  if (
    !(m.icons ?? []).some((i) => i.purpose === 'maskable') ||
    !(m.icons ?? []).some((i) => i.sizes === '192x192') ||
    !(m.icons ?? []).some((i) => i.sizes === '512x512')
  )
    fail('the manifest needs icons of 192, 512 and maskable');
}
const swFile = join(dir, 'sw.js');
if (!existsSync(swFile)) fail('sw.js is missing');
else {
  const sw = readFileSync(swFile, 'utf8');
  if (sw.includes('__GW_BUILD__')) fail('sw.js still has the placeholder');
  const lit = /"(\{\\"version\\":\\"[\w.-]+\\",\\"files\\":\[[^\]]*\]\})"/.exec(sw)?.[1];
  if (!lit) fail('sw.js does not carry the file list of the shell');
  else {
    const files = JSON.parse(JSON.parse(`"${lit}"`)).files;
    for (const need of ['index.html', 'offline.html']) if (!files.includes(need)) fail(`sw.js does not keep ${need}`);
    for (const f of files) {
      if (/^data\/|\.enc$|\.json$/i.test(f)) fail(`sw.js would keep a data file: ${f}`);
      if (!existsSync(join(dir, f))) fail(`sw.js keeps a file that does not exist: ${f}`);
    }
  }
  if (/\bimportScripts\b|\bimport\s*\(|^\s*import\s/m.test(sw)) fail('sw.js must not import other scripts');
}
if (existsSync(join(dir, 'offline.html'))) {
  const off = readFileSync(join(dir, 'offline.html'), 'utf8');
  if ([...off.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/gi)].length !== 1)
    fail('offline.html must have exactly one CSP policy');
  if (/<script\b[^>]*>[^<]+<\/script>/i.test(off)) fail('offline.html has an inline script');
}
if (!existsSync(join(dir, '_headers'))) fail('the _headers file is missing');
else if (!/frame-ancestors 'none'/.test(readFileSync(join(dir, '_headers'), 'utf8')))
  fail('_headers must include frame-ancestors');

if (errors.length) {
  console.error(`The site ${dir} does not meet the security policy:\n-  ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`site ${dir}: security policy checked`);
