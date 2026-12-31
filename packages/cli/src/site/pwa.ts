import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { z } from 'zod';
import { OFFLINE_PAGE, SHELL_PAGE, isPrivatePath, sanitizeBuild, type Build } from '@git-wrapped/core/pwa';
import { hardenHtml } from './harden';
import type { CspOptions } from './harden.types';

/* ---------------------------------------------------------------------------------------------
 * Web app manifest and service worker of each generated site. Every address is relative, so the
 * same build works at the root of a domain or under a path (a second site may live under /sub/).
 * ------------------------------------------------------------------------------------------- */

z.config({ jitless: true });

/** Colours of the site's two themes: the top bar (theme) and the page (background). Keep in step with the tokens of the web. */
export const LIGHT = { theme: '#ffffff', background: '#f8f9fa' } as const;
export const DARK = { theme: '#343a40', background: '#1d2125' } as const;

export const MANIFEST_FILE = 'manifest.webmanifest';
export const SW_FILE = 'sw.js';
export const SW_PLACEHOLDER = '__GW_BUILD__';

const COPY: Record<string, { description: string; open: string; journey: string }> = {
  en: { description: 'Your year in git, as a Wrapped.', open: 'Open my Wrapped', journey: 'My journey' },
  es: { description: 'Tu año en git, como un Wrapped.', open: 'Abrir mi Wrapped', journey: 'Mi trayectoria' },
};
const copyFor = (lang: string) => COPY[lang.slice(0, 2).toLowerCase()] ?? (COPY.en as (typeof COPY)[string]);

/** The name under the icon: the title if it fits, else as many whole words as fit, else the start of the first word. */
export function shortName(title: string, max = 12): string {
  const t = title.trim().replace(/\s+/g, ' ');
  if ([...t].length <= max) return t;
  let out = '';
  for (const w of t.split(' ')) {
    const next = out ? `${out} ${w}` : w;
    if ([...next].length > max) break;
    out = next;
  }
  return out || `${[...t].slice(0, max - 1).join('')}…`;
}

const icon = (src: string, sizes: string, type: string, purpose?: string) => ({
  src,
  sizes,
  type,
  ...(purpose ? { purpose } : {}),
});

export interface ManifestInput {
  title: string;
  languages: readonly string[];
}

export function buildManifest(i: ManifestInput) {
  const lang = i.languages[0] ?? 'en';
  const c = copyFor(lang);
  const shortcutIcons = [icon('./icon-192.png', '192x192', 'image/png')];
  return {
    name: i.title,
    short_name: shortName(i.title),
    description: c.description,
    lang,
    dir: 'ltr' as const,
    start_url: './',
    scope: './',
    display: 'standalone' as const,
    theme_color: LIGHT.theme,
    background_color: LIGHT.background,
    categories: ['productivity', 'business'],
    icons: [
      icon('./icon-192.png', '192x192', 'image/png', 'any'),
      icon('./icon-512.png', '512x512', 'image/png', 'any'),
      icon('./icon-maskable-512.png', '512x512', 'image/png', 'maskable'),
      icon('./favicon.svg', 'any', 'image/svg+xml', 'any'),
    ],
    shortcuts: [
      { name: c.open, short_name: c.open, url: './#/home', icons: shortcutIcons },
      { name: c.journey, short_name: c.journey, url: './#/journey', icons: shortcutIcons },
    ],
  };
}

const relUrl = z
  .string()
  .regex(/^\.\/[\w./#?=&%-]*$/, 'must be a relative path starting with ./')
  .refine((u) => !u.includes('..'), 'cannot leave the site');
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const manifestIcon = z
  .object({
    src: relUrl,
    sizes: z.string().regex(/^(?:any|\d+x\d+)$/),
    type: z.string().regex(/^image\/(?:png|svg\+xml|webp)$/),
    purpose: z.enum(['any', 'maskable', 'monochrome']).optional(),
  })
  .strict();

/** The manifest the browsers accept as installable: name, a relative start inside the scope, standalone, and icons of 192 and 512 (one maskable). */
export const ManifestSchema = z
  .object({
    name: z.string().min(1).max(200),
    short_name: z.string().min(1).max(24),
    description: z.string().min(1).max(300),
    lang: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/),
    dir: z.enum(['ltr', 'rtl', 'auto']),
    start_url: z.literal('./'),
    scope: z.literal('./'),
    display: z.enum(['standalone', 'minimal-ui', 'fullscreen']),
    theme_color: hex,
    background_color: hex,
    categories: z.array(z.string().min(1)).min(1),
    icons: z.array(manifestIcon).min(3),
    shortcuts: z
      .array(
        z
          .object({
            name: z.string().min(1).max(60),
            short_name: z.string().min(1).max(30),
            url: relUrl,
            icons: z.array(manifestIcon).min(1),
          })
          .strict(),
      )
      .max(4),
  })
  .strict()
  .superRefine((m, ctx) => {
    const has = (size: string, purpose: string) =>
      m.icons.some((i) => i.sizes === size && (i.purpose ?? 'any') === purpose && i.type === 'image/png');
    if (!has('192x192', 'any')) ctx.addIssue({ code: 'custom', message: 'the 192x192 icon is missing' });
    if (!has('512x512', 'any')) ctx.addIssue({ code: 'custom', message: 'the 512x512 icon is missing' });
    if (!has('512x512', 'maskable')) ctx.addIssue({ code: 'custom', message: 'the maskable 512x512 icon is missing' });
    for (const s of m.shortcuts)
      if (!s.url.startsWith('./#/'))
        ctx.addIssue({ code: 'custom', message: `the shortcut ${s.url} must open a route of the app (./#/...)` });
  });
export type Manifest = z.infer<typeof ManifestSchema>;

/** Checks a manifest and that every file it points to exists in the site. Returns the problems (empty when it is valid). */
export function validateManifest(m: unknown, dir: string): string[] {
  const r = ManifestSchema.safeParse(m);
  if (!r.success) return r.error.issues.map((i) => `${i.path.join('.') || 'manifest'}: ${i.message}`);
  const files = [...r.data.icons.map((i) => i.src), ...r.data.shortcuts.flatMap((s) => s.icons.map((i) => i.src))];
  return [...new Set(files)]
    .filter((f) => !existsSync(join(dir, f)))
    .map((f) => `the icon ${f} does not exist in the site`);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Adds to the page what the browser needs to treat it as an app: the manifest, the colours of the bar in each scheme (the page then
 * keeps the one that matches its theme) and the names iOS reads. Existing theme-color tags are replaced.
 */
export function injectHead(html: string, name: string, short: string): string {
  const tags = [
    `<link rel="manifest" href="./${MANIFEST_FILE}" crossorigin="use-credentials" />`,
    `<meta name="theme-color" media="(prefers-color-scheme: light)" content="${LIGHT.theme}" />`,
    `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${DARK.theme}" />`,
    '<meta name="mobile-web-app-capable" content="yes" />',
    '<meta name="apple-mobile-web-app-capable" content="yes" />',
    '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
    `<meta name="apple-mobile-web-app-title" content="${esc(short)}" />`,
    `<meta name="application-name" content="${esc(name)}" />`,
  ];
  let out = html
    .replace(
      /<meta\b[^>]*\sname\s*=\s*["']?(?:theme-color|mobile-web-app-capable|apple-mobile-web-app-[a-z-]+|application-name)["']?[^>]*>\s*/gi,
      '',
    )
    .replace(/<link\b[^>]*\srel\s*=\s*["']?manifest["']?[^>]*>\s*/gi, '');
  const block = tags.map((t) => `    ${t}`).join('\n');
  if (/<\/head>/i.test(out)) out = out.replace(/[ \t]*<\/head>/i, () => `${block}\n  </head>`);
  else throw new Error('The generated HTML has no </head>: the manifest cannot be linked.');
  return out;
}

export interface PwaResult {
  applied: boolean;
  manifest?: Manifest;
  warnings: string[];
}

/** Before hardening: writes the manifest and links it from the page. Does nothing if the web is not in the output (data only). */
export function preparePwa(out: string, i: ManifestInput): PwaResult {
  const page = join(out, 'index.html');
  if (!existsSync(page)) return { applied: false, warnings: [] };
  const manifest = buildManifest(i);
  const problems = validateManifest(manifest, out);
  // A web folder without the icons (an old or partial one) still publishes: it is just not installable, and the build says so.
  if (problems.length)
    return { applied: false, warnings: [`the web app will not be installable: ${problems.join('; ')}`] };
  writeFileSync(join(out, MANIFEST_FILE), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(page, injectHead(readFileSync(page, 'utf8'), manifest.name, manifest.short_name));
  return { applied: true, manifest: manifest as Manifest, warnings: [] };
}

/** Hardens the offline page like the main one: the same policy tag. */
export function hardenOffline(out: string, opts: CspOptions): void {
  const f = join(out, OFFLINE_PAGE);
  if (!existsSync(f)) return;
  writeFileSync(f, hardenHtml(readFileSync(f, 'utf8'), opts).html);
}

const STATIC = /\.(?:js|css|html|woff2?|png|svg|webp|ico|webmanifest|txt)$/i;
// The preview image of a shared link is for crawlers: the app never draws it, so it is not kept offline.
const SKIP = new Set([SW_FILE, '_headers', 'CNAME', '.nojekyll', 'robots.txt', 'og-image.png']);

function walk(dir: string, base: string, acc: string[]): void {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    const rel = relative(base, p).split(sep).join('/');
    if (e.isDirectory()) {
      if (rel !== 'data' && !e.name.startsWith('.')) walk(p, base, acc);
      continue;
    }
    if (!e.isFile() || SKIP.has(rel) || e.name.startsWith('.') || !STATIC.test(rel)) continue;
    acc.push(rel);
  }
}

/** The static files of the shell: everything the site needs to start, never the data. Sorted, so the build is reproducible. */
export function shellFiles(out: string): string[] {
  const acc: string[] = [];
  walk(out, out, acc);
  return acc.filter((f) => !isPrivatePath(f)).sort();
}

/** A version that changes when any shell file changes (and only then). */
export function versionOf(out: string, files: string[]): string {
  const h = createHash('sha256');
  for (const f of files) {
    h.update(f);
    h.update('\0');
    h.update(readFileSync(join(out, f)));
    h.update('\0');
  }
  return h.digest('hex').slice(0, 12);
}

/** Replaces the placeholder in the worker's source with the build. Throws if the worker was not compiled with it. */
export function fillWorker(source: string, build: Build): string {
  const re = new RegExp(`(["'\`])${SW_PLACEHOLDER}\\1`);
  if (!re.test(source))
    throw new Error(`sw.js does not hold the marker ${SW_PLACEHOLDER}; build the web app with “npm run build”.`);
  return source.replace(re, () => JSON.stringify(JSON.stringify(build)));
}

/** After hardening: lists the shell, derives the version from its content and completes sw.js. */
export function finishPwa(out: string): { version: string; files: string[] } | null {
  const sw = join(out, SW_FILE);
  if (!existsSync(join(out, SHELL_PAGE)) || !existsSync(sw)) return null;
  const files = shellFiles(out);
  if (!files.includes(SHELL_PAGE)) throw new Error('The site has no index.html to cache.');
  const build = sanitizeBuild({ version: versionOf(out, files), files });
  if (build.files.length !== files.length)
    throw new Error('A file of the site was taken as private and would not be cached.');
  writeFileSync(sw, fillWorker(readFileSync(sw, 'utf8'), build));
  if (statSync(sw).size > 64 * 1024) throw new Error('sw.js is too large.');
  return build;
}
