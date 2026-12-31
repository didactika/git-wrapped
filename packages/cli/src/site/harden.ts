import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

/* ---------------------------------------------------------------------------------------------
 * Content security policy (CSP) of the generated site, headers and output checks.
 * ------------------------------------------------------------------------------------------- */

export interface CspOptions {
  /** Additional origins the page may connect to (https://host). Added to those derived from the configuration. */
  connect?: string[];
  /** Allows inline <style> elements (`style-src 'unsafe-inline'`). By default only style attributes are allowed. */
  styleInline?: boolean;
}

/** Origins the browser may always connect to: live mode calls the GitHub API. */
export const DEFAULT_CONNECT = ['https://api.github.com'];

const ORIGIN = /^https:\/\/(\*\.)?[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;

/** Normalises “host”, “https://host” or “https://host/path” to an https origin. Rejects full wildcards and http. */
export function normalizeOrigin(raw: string): string {
  const s = raw.trim();
  if (!s || /\s/.test(s) || s === '*' || /^[a-z]+:\*?$/i.test(s)) throw new Error(`Invalid CSP origin: “${raw}” (a full wildcard would open the policy).`);
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
  const m = /^(https?:\/\/)([^/?#\s]+)/i.exec(withScheme);
  const origin = m ? `${m[1]}${m[2]}`.toLowerCase() : '';
  if (!ORIGIN.test(origin)) throw new Error(`Invalid CSP origin: “${raw}”. Use https://server[:port].`);
  return origin;
}

const asRecord = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/**
 * Network origins the browser sign-in needs, read from the `auth` section of the configuration if there is one:
 * the exchange service (`proxy`), the key service (`key_proxy`) and the server of each provider (GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud and Azure DevOps).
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
    // The browser talks to the server of the platform (code exchange and profile) and, on Bitbucket and Azure DevOps, to their fixed services.
    if (r.type === 'gitlab') add(r.host ?? 'gitlab.com');
    else if (r.type === 'gitea' || r.type === 'forgejo') add(r.host);
    else if (r.type === 'codeberg') add(r.host ?? 'codeberg.org');
    else if (r.type === 'bitbucket') add('https://api.bitbucket.org');
    else if (r.type === 'azure-devops') add('https://login.microsoftonline.com');
  }
  return [...out];
}

const sha256 = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

/** Builds the policy. `header: true` adds `frame-ancestors`, which is only honoured as an HTTP header. */
export function buildCsp(o: CspOptions & { scriptHashes?: string[]; styleHashes?: string[]; header?: boolean } = {}): string {
  const connect = [...new Set([...DEFAULT_CONNECT, ...(o.connect ?? []).map(normalizeOrigin)])];
  const style = ["'self'", ...(o.styleHashes ?? []), ...(o.styleInline ? ["'unsafe-inline'"] : [])];
  const d = [
    "default-src 'self'",
    `script-src 'self'${(o.scriptHashes ?? []).map((h) => ` ${h}`).join('')}`,
    `style-src ${style.join(' ')}`,
    // Style attributes (the player writes them on every screen) cannot run code; <style> elements are restricted.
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
 * Prepares the generated index.html: replaces any CSP with that of the site, removes remote stylesheets and resources,
 * computes the hash of inline scripts and styles (if any) and rejects `onclick=` handlers and `javascript:` URLs.
 * A remote `<script src>` is an error: the policy would block it and the site would not work.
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
      if (isRemote(src)) throw new Error(`The generated HTML loads a remote script (${src}); the site cannot depend on third-party servers.`);
      continue;
    }
    const type = (attr(`<script ${open}>`, 'type') ?? '').toLowerCase();
    if (/json/.test(type) && type !== 'importmap') continue; // data, not executed
    if (body.trim()) scriptHashes.push(sha256(body));
  }
  for (const m of out.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style[^>]*>/gi)) if ((m[1] as string).trim()) styleHashes.push(sha256(m[1] as string));

  for (const tag of out.match(/<[a-z][^<>]*>/gi) ?? []) {
    if (/\son[a-z]+\s*=/i.test(tag)) throw new Error(`The generated HTML holds an inline event handler (${tag.slice(0, 60)}…); the policy would block it.`);
    if (/\s(?:href|src|action|formaction)\s*=\s*["']?\s*javascript:/i.test(tag)) throw new Error('The generated HTML holds a javascript: URL.');
    if (!/^<(?:a|link|base)\b/i.test(tag)) {
      const src = attr(tag, 'src');
      if (src && isRemote(src)) throw new Error(`The generated HTML loads a remote resource (${src}).`);
    }
  }

  const csp = buildCsp({ ...opts, scriptHashes, styleHashes });
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <meta name="referrer" content="no-referrer" />`;
  const charset = /<meta\b[^>]*charset[^>]*>/i.exec(out);
  if (charset) out = out.slice(0, charset.index + charset[0].length) + `\n    ${meta}` + out.slice(charset.index + charset[0].length);
  else if (/<head\b[^>]*>/i.test(out)) out = out.replace(/<head\b[^>]*>/i, (h) => `${h}\n    ${meta}`);
  else throw new Error('The generated HTML has no <head>: the security policy cannot be inserted.');
  return { html: out, csp, removed, scriptHashes, styleHashes };
}

/** `_headers` file (Netlify, Cloudflare Pages): the headers a <meta> tag cannot express. */
export function headersFile(opts: CspOptions = {}, scriptHashes: string[] = [], styleHashes: string[] = []): string {
  const csp = buildCsp({ ...opts, scriptHashes, styleHashes, header: true });
  return [
    '# Security headers of git-wrapped. GitHub Pages ignores this file; Netlify and Cloudflare Pages apply it.',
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

/** Applies the policy to the site already copied into `out`: index.html, `_headers` and a warning about remote resources in stylesheets. */
export function hardenSite(out: string, opts: CspOptions = {}): HardenSiteResult {
  const file = join(out, 'index.html');
  const warnings: string[] = [];
  if (!existsSync(file)) return { applied: false, warnings: ['there is no index.html in the output; the security policy is not applied'] };
  const r = hardenHtml(readFileSync(file, 'utf8'), opts);
  writeFileSync(file, r.html);
  for (const u of r.removed) warnings.push(`the remote resource ${u} was removed from index.html`);
  writeFileSync(join(out, '_headers'), headersFile(opts, r.scriptHashes, r.styleHashes));
  for (const f of listFiles(out, (p) => /\.css$/i.test(p))) {
    const css = readFileSync(f, 'utf8');
    const m = /@import\s+(?:url\()?["']?https?:|url\(\s*["']?https?:\/\/[^)"']+/i.exec(css);
    if (m) warnings.push(`the stylesheet ${relative(out, f)} loads a remote resource (${m[0].slice(0, 80)})`);
  }
  return { applied: true, csp: r.csp, warnings };
}

/* ---------------------------------------------------------------------------------------------
 * Paths, sizes and secrets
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
  // Only “..” goes up a folder: a name starting with two dots (such as “..data” in a mounted ConfigMap) stays inside.
  return r === '' || (r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r));
};

/** Resolves `p` against `base` and requires it to stay inside one of the allowed directories (by default `base` and the working directory). */
export function resolveInside(base: string, p: string, roots: string[] = [base, process.cwd()], what = 'The path'): string {
  const full = resolve(base, p);
  if (!roots.some((r) => isInside(full, r))) throw new Error(`${what} “${p}” is outside the configuration directory and the working directory.`);
  return full;
}

/** Reads a text file with a size cap. */
export function readLimited(path: string, maxBytes: number, what = 'The file'): string {
  const size = statSync(path).size;
  if (size > maxBytes) throw new Error(`${what} takes ${size} bytes; the maximum allowed is ${maxBytes}.`);
  return readFileSync(path, 'utf8');
}

/** Fails if any secret (or its encoded form) appears in the files of `dir`. Never includes the value in the message. */
export function assertNoSecrets(dir: string, secrets: Iterable<string | undefined>): void {
  const list = [...new Set([...secrets].filter((s): s is string => !!s && s.length >= 8))];
  if (!list.length) return;
  const needles = list.flatMap((s) => [s, Buffer.from(s).toString('base64'), encodeURIComponent(s)]);
  for (const f of listFiles(dir)) {
    if (statSync(f).size > 64 * 1024 * 1024) continue;
    const text = readFileSync(f, 'latin1');
    if (needles.some((n) => text.includes(n))) throw new Error(`A secret appears in the generated site (${relative(dir, f)}). Nothing is published.`);
  }
}
