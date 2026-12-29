/**
 * Lógica pura de compartir una pantalla: formatos de imagen, nombres de archivo, enlaces de las redes y qué sabe hacer el
 * navegador. Sin DOM (se pasan los objetos del navegador), así que se prueba en Node.
 */

export type ShareFormat = 'story' | 'post' | 'square';

/** Tamaño final en píxeles de cada formato. */
export const FORMATS: Record<ShareFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  post: { w: 1080, h: 1350 },
  square: { w: 1080, h: 1080 },
};
export const FORMAT_ORDER: readonly ShareFormat[] = ['story', 'post', 'square'];

/** Lienzo de trabajo en píxeles CSS (se rasteriza multiplicando por `pixelRatio` hasta el tamaño final). */
export const CANVAS_W = 360;
export function canvasFor(fmt: ShareFormat): { w: number; h: number; ratio: number } {
  const f = FORMATS[fmt]; const ratio = f.w / CANVAS_W;
  return { w: CANVAS_W, h: Math.round(f.h / ratio), ratio };
}

/** La pantalla vertical de 360 × 640 se coloca centrada en el lienzo; en historia ocupa todo, en los demás se reduce con margen. */
export function cardFor(fmt: ShareFormat): { scale: number; w: number; h: number; x: number; y: number } {
  const c = canvasFor(fmt); const base = { w: 360, h: 640 };
  if (fmt === 'story') return { scale: 1, w: base.w, h: base.h, x: 0, y: 0 };
  const margin = 22; const room = 26; // arriba el margen, abajo el margen y la marca
  const scale = (c.h - margin - margin - room) / base.h;
  const w = base.w * scale;
  return { scale, w, h: base.h * scale, x: (c.w - w) / 2, y: margin };
}

/** Nombre neutro (pantalla y periodo): no lleva el identificador de la persona, que puede ser su usuario. */
export function fileName(slideId: string, year: string, fmt: ShareFormat): string {
  const safe = (s: string) => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
  return `git-wrapped-${safe(slideId)}-${safe(year)}-${fmt}.png`;
}

/** Enlace al sitio sin hash ni consulta: nunca lleva datos de la persona. */
export function siteUrl(loc: { origin: string; pathname: string }): string {
  return `${loc.origin}${loc.pathname}`;
}

export type Network = 'facebook' | 'x' | 'linkedin' | 'whatsapp' | 'telegram' | 'email';
export const NETWORKS: readonly Network[] = ['facebook', 'x', 'linkedin', 'whatsapp', 'telegram', 'email'];

/** Direcciones de las intenciones web de cada red. Solo llevan el texto y el enlace al sitio; la imagen se adjunta aparte. */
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
  /** El selector nativo acepta archivos (móvil y algunos navegadores de escritorio). */
  nativeFiles: boolean;
  /** Se puede copiar una imagen al portapapeles. */
  copyImage: boolean;
}

interface NavLike { canShare?: (d: { files?: File[] }) => boolean; share?: unknown; clipboard?: { write?: unknown } }

/** Qué puede hacer este navegador. `file` es un archivo de muestra para preguntar a `canShare`. */
export function capabilities(nav: NavLike, hasClipboardItem: boolean, file: File | null): Caps {
  let nativeFiles = false;
  try { nativeFiles = typeof nav.share === 'function' && typeof nav.canShare === 'function' && !!file && nav.canShare({ files: [file] }); } catch { nativeFiles = false; }
  return { nativeFiles, copyImage: hasClipboardItem && typeof nav.clipboard?.write === 'function' };
}

/** `true` si el error es que la persona cerró el selector de compartir (no es un fallo). */
export const isCancel = (e: unknown): boolean => !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError';
