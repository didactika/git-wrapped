/**
 * Pure logic of sharing a screen: image formats, file names, links of the networks and what the
 * browser can do. No DOM (the browser objects are passed in), so it is tested in Node.
 */

export type ShareFormat = 'story' | 'post' | 'square';

/** Final size in pixels of each format. */
export const FORMATS: Record<ShareFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  post: { w: 1080, h: 1350 },
  square: { w: 1080, h: 1080 },
};
export const FORMAT_ORDER: readonly ShareFormat[] = ['story', 'post', 'square'];

/** Working canvas in CSS pixels (rasterised by multiplying by `pixelRatio` up to the final size). */
export const CANVAS_W = 360;
export function canvasFor(fmt: ShareFormat): { w: number; h: number; ratio: number } {
  const f = FORMATS[fmt];
  const ratio = f.w / CANVAS_W;
  return { w: CANVAS_W, h: Math.round(f.h / ratio), ratio };
}

/** Height of the strip under the screen where the story format writes the brand, so that it lies on no frame of a design. */
export const BRAND_ROOM = 22;

/** The upright 360 × 640 screen is placed centred on the canvas; in story it fills it but for the strip of the brand, in the others it is reduced with a margin. */
export function cardFor(fmt: ShareFormat): { scale: number; w: number; h: number; x: number; y: number } {
  const c = canvasFor(fmt);
  const base = { w: 360, h: 640 };
  if (fmt === 'story') return { scale: 1, w: base.w, h: base.h - BRAND_ROOM, x: 0, y: 0 };
  const margin = 22;
  const room = 26; // the margin above, the margin and the brand below
  const scale = (c.h - margin - margin - room) / base.h;
  const w = base.w * scale;
  return { scale, w, h: base.h * scale, x: (c.w - w) / 2, y: margin };
}

/** Neutral name (screen and period): it does not carry the person's identifier, which may be their user name. */
export function fileName(slideId: string, year: string, fmt: ShareFormat): string {
  const safe = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{M}+/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'x';
  return `git-wrapped-${safe(slideId)}-${safe(year)}-${fmt}.png`;
}

/** Link to the site without hash or query: it never carries data of the person. */
export function siteUrl(loc: { origin: string; pathname: string }): string {
  return `${loc.origin}${loc.pathname}`;
}

export type Network = 'facebook' | 'x' | 'linkedin' | 'whatsapp' | 'telegram' | 'email';
export const NETWORKS: readonly Network[] = ['facebook', 'x', 'linkedin', 'whatsapp', 'telegram', 'email'];

/** Addresses of the web intents of each network. They only carry the text and the link to the site; the image is attached apart. */
export function networkLinks(text: string, url: string, subject = text): Record<Network, string> {
  const e = encodeURIComponent;
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}&quote=${e(text)}`,
    x: `https://x.com/intent/post?text=${e(text)}&url=${e(url)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`,
    whatsapp: `https://wa.me/?text=${e(`${text} ${url}`)}`,
    telegram: `https://t.me/share/url?url=${e(url)}&text=${e(text)}`,
    email: `mailto:?subject=${e(subject)}&body=${e(`${text}\n\n${url}`)}`,
  };
}

export const INSTAGRAM_URL = 'https://www.instagram.com/';

export interface Caps {
  /** The native picker accepts files (phones and some desktop browsers). */
  nativeFiles: boolean;
  /** An image can be copied to the clipboard. */
  copyImage: boolean;
}

interface NavLike {
  canShare?: (d: { files?: File[] }) => boolean;
  share?: unknown;
  clipboard?: { write?: unknown };
}

/** What this browser can do. `file` is a sample file to ask `canShare` with. */
export function capabilities(nav: NavLike, hasClipboardItem: boolean, file: File | null): Caps {
  let nativeFiles = false;
  try {
    nativeFiles =
      typeof nav.share === 'function' &&
      typeof nav.canShare === 'function' &&
      !!file &&
      nav.canShare({ files: [file] });
  } catch {
    nativeFiles = false;
  }
  return { nativeFiles, copyImage: hasClipboardItem && typeof nav.clipboard?.write === 'function' };
}

/** `true` if the error is that the person closed the share picker (not a failure). */
export const isCancel = (e: unknown): boolean =>
  !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError';
