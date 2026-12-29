import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

/* ---------------------------------------------------------------------------------------------
 * Política de seguridad de contenido (CSP) del sitio generado, cabeceras y comprobaciones de salida.
 * ------------------------------------------------------------------------------------------- */

export interface CspOptions {
  /** Orígenes adicionales a los que puede conectarse la página (https://host). Se suman a los derivados de la configuración. */
  connect?: string[];
  /** Permite elementos <style> en línea (`style-src 'unsafe-inline'`). Por defecto solo se permiten atributos style. */
  styleInline?: boolean;
}

/** Orígenes a los que siempre puede conectarse el navegador: el modo en directo llama a la API de GitHub. */
export const DEFAULT_CONNECT = ['https://api.github.com'];

const ORIGIN = /^https:\/\/(\*\.)?[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;

/** Normaliza «host», «https://host» o «https://host/ruta» a un origen https. Rechaza comodines totales y http. */
export function normalizeOrigin(raw: string): string {
  const s = raw.trim();
  if (!s || /\s/.test(s) || s === '*' || /^[a-z]+:\*?$/i.test(s)) throw new Error(`Origen de CSP no válido: «${raw}» (un comodín total abriría la política).`);
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
  const m = /^(https?:\/\/)([^/?#\s]+)/i.exec(withScheme);
  const origin = m ? `${m[1]}${m[2]}`.toLowerCase() : '';
  if (!ORIGIN.test(origin)) throw new Error(`Origen de CSP no válido: «${raw}». Use https://servidor[:puerto].`);
  return origin;
}

const asRecord = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/**
 * Orígenes de red que necesita el inicio de sesión del navegador, leídos de la sección `auth` de la configuración si existe:
 * el servicio de intercambio (`proxy`), el servicio de claves (`key_proxy`) y el servidor de cada proveedor (GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud y Azure DevOps).
 */
export function connectOrigins(cfg: unknown): string[] {
  const auth = asRecord(asRecord(cfg)?.auth);
  if (!auth) return [];
  const out = new Set<string>();
  const add = (v: unknown) => { const s = str(v); if (s) out.add(normalizeOrigin(s)); };
  add(auth.key_proxy);
  add(asRecord(auth.github)?.proxy);
  for (const g of Array.isArray(auth.gitlab) ? auth.gitlab : []) add(asRecord(g)?.host);
  for (const p of Array.isArray(auth.providers) ? auth.providers : []) {
    const r = asRecord(p);
    if (!r || r.visible === false) continue;
    add(r.proxy);
    // El navegador habla con el servidor de la plataforma (canje del código y perfil) y, en Bitbucket y Azure DevOps, con sus servicios fijos.
    if (r.type === 'gitlab') add(r.host ?? 'gitlab.com');
    else if (r.type === 'gitea' || r.type === 'forgejo') add(r.host);
    else if (r.type === 'codeberg') add(r.host ?? 'codeberg.org');
    else if (r.type === 'bitbucket') add('https://api.bitbucket.org');
    else if (r.type === 'azure-devops') add('https://login.microsoftonline.com');
  }
  return [...out];
}

const sha256 = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

/** Construye la política. `header: true` añade `frame-ancestors`, que solo se respeta como cabecera HTTP. */
export function buildCsp(o: CspOptions & { scriptHashes?: string[]; styleHashes?: string[]; header?: boolean } = {}): string {
  const connect = [...new Set([...DEFAULT_CONNECT, ...(o.connect ?? []).map(normalizeOrigin)])];
  const style = ["'self'", ...(o.styleHashes ?? []), ...(o.styleInline ? ["'unsafe-inline'"] : [])];
  const d = [
    "default-src 'self'",
    `script-src 'self'${(o.scriptHashes ?? []).map((h) => ` ${h}`).join('')}`,
    `style-src ${style.join(' ')}`,
    // Los atributos style (los escribe el reproductor en cada pantalla) no pueden ejecutar código; los elementos <style> sí se restringen.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${connect.join(' ')}`,
    "media-src 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ];
  if (o.header) d.push("frame-ancestors 'none'");
  return d.join('; ');
}

export const PERMISSIONS_POLICY = 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), interest-cohort=()';

/* ---------------------------------------------------------------------------------------------
 * HTML
 * ------------------------------------------------------------------------------------------- */

export interface HardenResult { html: string; csp: string; removed: string[]; scriptHashes: string[]; styleHashes: string[] }

const isRemote = (u: string) => /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(u.trim()) || /^(?:https?|ftp|ws|wss):/i.test(u.trim());
const attr = (tag: string, name: string): string | undefined => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag)?.slice(1).find((x) => x !== undefined);

/**
 * Prepara el index.html generado: sustituye cualquier CSP por la del sitio, quita las hojas de estilo y recursos remotos,
 * calcula el hash de los scripts y estilos en línea (si los hay) y rechaza los manejadores `onclick=` y las URL `javascript:`.
 * Un `<script src>` remoto es un error: la política lo bloquearía y el sitio no funcionaría.
 */
export function hardenHtml(html: string, opts: CspOptions = {}): HardenResult {
  const removed: string[] = [];
  let out = html.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>\s*/gi, '');
  out = out.replace(/<meta\b[^>]*\sname\s*=\s*["']?referrer["']?[^>]*>\s*/gi, '');

  out = out.replace(/<link\b[^>]*>\s*/gi, (tag) => {
    const href = attr(tag, 'href');
    if (href && isRemote(href)) { removed.push(href); return ''; }
    return tag;
  });

  const scriptHashes: string[] = []; const styleHashes: string[] = [];
  for (const m of out.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script[^>]*>/gi)) {
    const open = m[1] as string; const body = m[2] as string;
    const src = attr(`<script ${open}>`, 'src');
    if (src !== undefined) {
      if (isRemote(src)) throw new Error(`El HTML generado carga un script remoto (${src}); el sitio no puede depender de servidores de terceros.`);
      continue;
    }
    const type = (attr(`<script ${open}>`, 'type') ?? '').toLowerCase();
    if (/json/.test(type) && type !== 'importmap') continue; // datos, no se ejecutan
    if (body.trim()) scriptHashes.push(sha256(body));
  }
  for (const m of out.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style[^>]*>/gi)) if ((m[1] as string).trim()) styleHashes.push(sha256(m[1] as string));

  for (const tag of out.match(/<[a-z][^<>]*>/gi) ?? []) {
    if (/\son[a-z]+\s*=/i.test(tag)) throw new Error(`El HTML generado contiene un manejador de eventos en línea (${tag.slice(0, 60)}…); la política lo bloquearía.`);
    if (/\s(?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/i.test(tag)) throw new Error('El HTML generado contiene una URL javascript:.');
    if (!/^<(?:a|link|base)\b/i.test(tag)) {
      const src = attr(tag, 'src');
      if (src && isRemote(src)) throw new Error(`El HTML generado carga un recurso remoto (${src}).`);
    }
  }

  const csp = buildCsp({ ...opts, scriptHashes, styleHashes });
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <meta name="referrer" content="no-referrer" />`;
  const charset = /<meta\b[^>]*charset[^>]*>/i.exec(out);
  if (charset) out = out.slice(0, charset.index + charset[0].length) + `\n    ${meta}` + out.slice(charset.index + charset[0].length);
  else if (/<head\b[^>]*>/i.test(out)) out = out.replace(/<head\b[^>]*>/i, (h) => `${h}\n    ${meta}`);
  else throw new Error('El HTML generado no tiene <head>: no se puede insertar la política de seguridad.');
  return { html: out, csp, removed, scriptHashes, styleHashes };
}

/** Archivo `_headers` (Netlify, Cloudflare Pages): las cabeceras que una etiqueta <meta> no puede expresar. */
export function headersFile(opts: CspOptions = {}, scriptHashes: string[] = [], styleHashes: string[] = []): string {
  const csp = buildCsp({ ...opts, scriptHashes, styleHashes, header: true });
  return [
    '# Cabeceras de seguridad de git-wrapped. GitHub Pages ignora este archivo; Netlify y Cloudflare Pages lo aplican.',
    '/*',
    `  Content-Security-Policy: ${csp}`,
    '  Referrer-Policy: no-referrer',
    `  Permissions-Policy: ${PERMISSIONS_POLICY}`,
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Cross-Origin-Opener-Policy: same-origin-allow-popups',
    '  Cross-Origin-Resource-Policy: same-origin',
    '/sw.js',
    '  Cache-Control: no-cache',
    '/data/*',
    '  Cache-Control: no-cache',
    '',
  ].join('\n');
}

export interface HardenSiteResult { applied: boolean; csp?: string; warnings: string[] }

/** Aplica la política al sitio ya copiado en `out`: index.html, `_headers` y aviso de recursos remotos en las hojas de estilo. */
export function hardenSite(out: string, opts: CspOptions = {}): HardenSiteResult {
  const file = join(out, 'index.html');
  const warnings: string[] = [];
  if (!existsSync(file)) return { applied: false, warnings: ['no hay index.html en la salida; no se aplica la política de seguridad'] };
  const r = hardenHtml(readFileSync(file, 'utf8'), opts);
  writeFileSync(file, r.html);
  for (const u of r.removed) warnings.push(`se quitó el recurso remoto ${u} de index.html`);
  writeFileSync(join(out, '_headers'), headersFile(opts, r.scriptHashes, r.styleHashes));
  for (const f of listFiles(out, (p) => /\.css$/i.test(p))) {
    const css = readFileSync(f, 'utf8');
    const m = /@import\s+(?:url\()?["']?https?:|url\(\s*["']?https?:\/\/[^)"']+/i.exec(css);
    if (m) warnings.push(`la hoja de estilos ${relative(out, f)} carga un recurso remoto (${m[0].slice(0, 80)})`);
  }
  return { applied: true, csp: r.csp, warnings };
}

/* ---------------------------------------------------------------------------------------------
 * Rutas, tamaños y secretos
 * ------------------------------------------------------------------------------------------- */

function listFiles(dir: string, keep: (p: string) => boolean = () => true, max = 5000): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (out.length >= max) return;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p); else if (e.isFile() && keep(p)) out.push(p);
    }
  };
  if (existsSync(dir)) walk(dir);
  return out;
}

export const isInside = (child: string, parent: string): boolean => {
  const r = relative(resolve(parent), resolve(child));
  // Solo «..» sube de carpeta: un nombre que empieza por dos puntos (como «..data» en un ConfigMap montado) queda dentro.
  return r === '' || (r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r));
};

/** Resuelve `p` respecto a `base` y exige que quede dentro de alguno de los directorios permitidos (por defecto `base` y el directorio de trabajo). */
export function resolveInside(base: string, p: string, roots: string[] = [base, process.cwd()], what = 'La ruta'): string {
  const full = resolve(base, p);
  if (!roots.some((r) => isInside(full, r))) throw new Error(`${what} «${p}» queda fuera del directorio de la configuración y del directorio de trabajo.`);
  return full;
}

/** Lee un archivo de texto con un tope de tamaño. */
export function readLimited(path: string, maxBytes: number, what = 'El archivo'): string {
  const size = statSync(path).size;
  if (size > maxBytes) throw new Error(`${what} ocupa ${size} bytes; el máximo admitido es ${maxBytes}.`);
  return readFileSync(path, 'utf8');
}

/** Falla si algún secreto (o su versión codificada) aparece en los archivos de `dir`. Nunca incluye el valor en el mensaje. */
export function assertNoSecrets(dir: string, secrets: Iterable<string | undefined>): void {
  const list = [...new Set([...secrets].filter((s): s is string => !!s && s.length >= 8))];
  if (!list.length) return;
  const needles = list.flatMap((s) => [s, Buffer.from(s).toString('base64'), encodeURIComponent(s)]);
  for (const f of listFiles(dir)) {
    if (statSync(f).size > 64 * 1024 * 1024) continue;
    const text = readFileSync(f, 'latin1');
    if (needles.some((n) => text.includes(n))) throw new Error(`Un secreto aparece en el sitio generado (${relative(dir, f)}). No se publica nada.`);
  }
}
