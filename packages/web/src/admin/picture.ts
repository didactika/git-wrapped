/**
 * An own image, made in the browser: a square crop of the chosen file drawn again at most at 256 × 256 pixels and encoded
 * as WebP (PNG where the browser cannot), smaller until it is under the limit. Drawing it again leaves its metadata behind.
 */
import { MAX_IMAGE_SIDE, checkImage } from '@git-wrapped/core';

/** Largest source file, and largest source picture, that are opened. */
export const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
export const MAX_SOURCE_PIXELS = 50_000_000;
export type SourceProblem = 'svg' | 'type' | 'big' | 'unreadable';

/** What is wrong with a file before it is opened. SVG is refused: it is a document, not a picture. */
export function sourceProblem(f: { name: string; type: string; size: number }): SourceProblem | null {
  if (f.type === 'image/svg+xml' || /\.svgz?$/i.test(f.name)) return 'svg';
  if (f.type && !f.type.startsWith('image/')) return 'type';
  return f.size > MAX_SOURCE_BYTES ? 'big' : null;
}

export interface Crop { /** 1 shows as much as the square can take; more comes closer. */ zoom: number; /** Where the square lies over what is left out, from 0 to 1 on each axis. */ x: number; y: number }
export const FULL: Crop = { zoom: 1, x: 0.5, y: 0.5 };
/** The square of the source a crop takes. */
export function cropSquare(width: number, height: number, c: Crop): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height) / Math.max(1, c.zoom);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return { sx: (width - side) * clamp(c.x), sy: (height - side) * clamp(c.y), side };
}

/** Draws the crop at `size` pixels and gives it as a data URI of the asked type (a browser that cannot gives PNG). */
export type Draw = (size: number, type: 'image/webp' | 'image/png', quality: number) => string;

const SIZES = [MAX_IMAGE_SIDE, 208, 176, 144, 112, 88, 64];
const QUALITIES = [0.92, 0.82, 0.7, 0.55];
/** The best picture under the limit: first less quality, then fewer pixels. Null if not even the smallest fits. */
export function encodeImage(draw: Draw, source: number = MAX_IMAGE_SIDE): string | null {
  // A small source is not blown up.
  const sizes = [...new Set(SIZES.map((s) => Math.min(s, Math.max(1, Math.round(source)))))];
  let webp = true;
  for (const size of sizes) {
    if (webp) {
      for (const q of QUALITIES) {
        const uri = draw(size, 'image/webp', q);
        if (!uri.startsWith('data:image/webp')) { webp = false; break; }
        if (checkImage(uri).ok) return uri;
      }
      if (webp) continue;
    }
    const uri = draw(size, 'image/png', 1);
    if (checkImage(uri).ok) return uri;
  }
  return null;
}

/** Opens a file as a picture the canvas can draw. */
export async function openPicture(f: File): Promise<{ ok: true; image: ImageBitmap } | { ok: false; problem: SourceProblem }> {
  const early = sourceProblem(f);
  if (early) return { ok: false, problem: early };
  try {
    const image = await createImageBitmap(f);
    if (image.width * image.height > MAX_SOURCE_PIXELS) { image.close(); return { ok: false, problem: 'big' }; }
    return { ok: true, image };
  } catch { return { ok: false, problem: 'unreadable' }; }
}

export function drawCrop(canvas: HTMLCanvasElement, image: ImageBitmap, c: Crop, size: number): void {
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const { sx, sy, side } = cropSquare(image.width, image.height, c);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(image, sx, sy, side, side, 0, 0, size, size);
}

export function pictureOf(image: ImageBitmap, c: Crop): string | null {
  const canvas = document.createElement('canvas');
  return encodeImage((size, type, quality) => { drawCrop(canvas, image, c, size); return canvas.toDataURL(type, quality); }, cropSquare(image.width, image.height, c).side);
}
