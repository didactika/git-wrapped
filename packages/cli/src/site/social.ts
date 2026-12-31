/**
 * What a link to the site shows when it is shared: the title, a description and, where the public address of the site is known,
 * a preview image. Crawlers run no scripts, so it is written into the page at build time.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SOCIAL_IMAGE = 'og-image.png';

const COPY = {
  en: {
    locale: 'en_US',
    description: 'Your year in git, told as a story: commits, rhythm, languages, badges and your own archetype.',
    image: 'git-wrapped: your year in git, told as a story',
  },
  es: {
    locale: 'es_ES',
    description:
      'Tu año en git, contado como una historia: commits, ritmo, lenguajes, insignias y un arquetipo propio.',
    image: 'git-wrapped: tu año en git, contado como una historia',
  },
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export interface SocialInput {
  title: string;
  languages: readonly string[];
  /** Public address of the site. Without it there is no image: crawlers only take an absolute one. */
  url?: string;
}

/** The address as a folder, without query or fragment. */
const folder = (url: string): string => {
  const u = new URL(url);
  return `${u.origin}${u.pathname.replace(/\/?$/, '/')}`;
};

export function injectSocial(html: string, i: SocialInput, image: boolean): string {
  const copy = i.languages[0]?.startsWith('es') ? COPY.es : COPY.en;
  const base = i.url ? folder(i.url) : null;
  const picture = base && image ? `${base}${SOCIAL_IMAGE}` : null;
  const meta = (key: 'name' | 'property', id: string, content: string) =>
    `<meta ${key}="${id}" content="${esc(content)}" />`;
  const tags = [
    meta('name', 'description', copy.description),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', i.title),
    meta('property', 'og:title', i.title),
    meta('property', 'og:description', copy.description),
    meta('property', 'og:locale', copy.locale),
    ...(base ? [meta('property', 'og:url', base)] : []),
    ...(picture
      ? [
          meta('property', 'og:image', picture),
          meta('property', 'og:image:type', 'image/png'),
          meta('property', 'og:image:width', '1200'),
          meta('property', 'og:image:height', '630'),
          meta('property', 'og:image:alt', copy.image),
        ]
      : []),
    meta('name', 'twitter:card', picture ? 'summary_large_image' : 'summary'),
    meta('name', 'twitter:title', i.title),
    meta('name', 'twitter:description', copy.description),
    ...(picture ? [meta('name', 'twitter:image', picture)] : []),
  ];
  // Replaced through functions: a “$” in the title is text.
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${esc(i.title)}</title>`)
    .replace(/[ \t]*<\/head>/i, () => `${tags.map((t) => `    ${t}`).join('\n')}\n  </head>`);
}

/** Before hardening, on the page of the site. Does nothing if the web is not in the output (data only). */
export function writeSocial(out: string, i: SocialInput): void {
  const page = join(out, 'index.html');
  if (!existsSync(page)) return;
  writeFileSync(page, injectSocial(readFileSync(page, 'utf8'), i, existsSync(join(out, SOCIAL_IMAGE))));
}
