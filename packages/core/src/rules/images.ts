/**
 * Own images of badges and archetypes. A rules file keeps them once, in `images` (id → data URI), and its rules name them by id.
 * Only small raster images: the kind is read from the first bytes and must be the declared one, so nothing that a browser
 * would treat as a document (SVG) and no address of another site can get in.
 */

export const MAX_IMAGES = 24;
export const MAX_IMAGE_SIDE = 256;
/** Bytes of one image, decoded. */
export const MAX_IMAGE_BYTES = 40 * 1024;
/**
 * Bytes of all the images together, decoded. With the rest of the file it stays under the megabyte that a settings repository
 * on GitHub can be read with.
 */
export const MAX_IMAGES_BYTES = 512 * 1024;
export const IMAGE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const IMAGE_TYPES = ['png', 'jpeg', 'webp'] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];
export type ImageProblem = 'id' | 'format' | 'type' | 'size' | 'dimensions';

const DATA_URI = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

/** Whether a text has the only form an image is ever written into a page with. It does not look at the bytes. */
export const isImageUri = (v: unknown): v is string => typeof v === 'string' && DATA_URI.test(v);

const bytesOf = (base64: string): Uint8Array | null => {
  try {
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
};
const ascii = (b: Uint8Array, at: number, text: string): boolean =>
  [...text].every((c, i) => b[at + i] === c.charCodeAt(0));
const be16 = (b: Uint8Array, at: number) => ((b[at] ?? 0) << 8) | (b[at + 1] ?? 0);
const le16 = (b: Uint8Array, at: number) => ((b[at + 1] ?? 0) << 8) | (b[at] ?? 0);
const le24 = (b: Uint8Array, at: number) => le16(b, at) | ((b[at + 2] ?? 0) << 16);

function sniff(b: Uint8Array): ImageType | null {
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  return ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP') ? 'webp' : null;
}

function sizeOf(type: ImageType, b: Uint8Array): [number, number] | null {
  if (type === 'png')
    return ascii(b, 12, 'IHDR') ? [(be16(b, 16) << 16) | be16(b, 18), (be16(b, 20) << 16) | be16(b, 22)] : null;
  if (type === 'webp') {
    if (ascii(b, 12, 'VP8 ')) return [le16(b, 26) & 0x3fff, le16(b, 28) & 0x3fff];
    if (ascii(b, 12, 'VP8X')) return [le24(b, 24) + 1, le24(b, 27) + 1];
    if (ascii(b, 12, 'VP8L') && b[20] === 0x2f) {
      const v = le24(b, 21) | ((b[24] ?? 0) << 24);
      return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1];
    }
    return null;
  }
  // JPEG: the segments up to the frame header (SOF0…SOF15, without the tables DHT, JPG and DAC).
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1] ?? 0;
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
      return [be16(b, i + 7), be16(b, i + 5)];
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2;
      continue;
    }
    i += 2 + be16(b, i + 2);
  }
  return null;
}

/** Decoded size of an image, or why it is not accepted. */
export function checkImage(
  uri: unknown,
): { ok: true; bytes: number; type: ImageType } | { ok: false; problem: Exclude<ImageProblem, 'id'> } {
  if (typeof uri !== 'string') return { ok: false, problem: 'format' };
  if (uri.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 64) return { ok: false, problem: 'size' };
  const m = DATA_URI.exec(uri);
  const b = m && bytesOf(m[2] as string);
  if (!m || !b) return { ok: false, problem: 'format' };
  if (sniff(b) !== m[1]) return { ok: false, problem: 'type' };
  if (b.length > MAX_IMAGE_BYTES) return { ok: false, problem: 'size' };
  const size = sizeOf(m[1] as ImageType, b);
  if (!size || !size.every((v) => v >= 1 && v <= MAX_IMAGE_SIDE)) return { ok: false, problem: 'dimensions' };
  return { ok: true, bytes: b.length, type: m[1] as ImageType };
}

export interface ImagesIssue {
  id: string;
  problem: ImageProblem | 'count' | 'total';
}

/** What is wrong with the `images` of a rules file. Nothing when there are none. */
export function imagesIssues(images: unknown): ImagesIssue[] {
  if (images === undefined || images === null) return [];
  if (typeof images !== 'object' || Array.isArray(images)) return [{ id: '', problem: 'format' }];
  const entries = Object.entries(images as Record<string, unknown>);
  if (entries.length > MAX_IMAGES) return [{ id: '', problem: 'count' }];
  const out: ImagesIssue[] = [];
  let total = 0;
  for (const [id, uri] of entries) {
    if (!IMAGE_ID.test(id)) {
      out.push({ id: id.slice(0, 40), problem: 'id' });
      continue;
    }
    const r = checkImage(uri);
    if (r.ok) total += r.bytes;
    else out.push({ id, problem: r.problem });
  }
  if (total > MAX_IMAGES_BYTES) out.push({ id: '', problem: 'total' });
  return out;
}
