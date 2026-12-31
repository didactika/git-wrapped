import { NS_HTML } from './copy-tree';

/** Does any character used fall in the `unicode-range` of a font face? */
export function rangeHas(range: string, chars: ReadonlySet<number>): boolean {
  if (!range.trim()) return true;
  for (const tok of range.split(',')) {
    const t = tok.trim().replace(/^u\+/i, '');
    if (!t) continue;
    let lo: number;
    let hi: number;
    if (t.includes('?')) {
      lo = parseInt(t.replace(/\?/g, '0'), 16);
      hi = parseInt(t.replace(/\?/g, 'f'), 16);
    } else if (t.includes('-')) {
      const [a, b] = t.split('-');
      lo = parseInt(a as string, 16);
      hi = parseInt(b as string, 16);
    } else lo = hi = parseInt(t, 16);
    if (Number.isNaN(lo) || Number.isNaN(hi)) return true;
    for (const c of chars) if (c >= lo && c <= hi) return true;
  }
  return false;
}

const dataUrls = new Map<string, Promise<string>>();
function toDataUrl(url: string): Promise<string> {
  let p = dataUrls.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        return r.blob();
      })
      .then(
        (b) =>
          new Promise<string>((ok, no) => {
            const f = new FileReader();
            f.onload = () => ok(f.result as string);
            f.onerror = () => no(f.error);
            f.readAsDataURL(b);
          }),
      );
    p.catch(() => dataUrls.delete(url));
    dataUrls.set(url, p);
  }
  return p;
}

/** A font that travels in the picture, with a character in use that it draws: what shows that it has arrived. */
interface Face {
  fam: string;
  style: string;
  weight: string;
  ch: string;
}

/** The first character in use that paints something and that this range covers. */
export function probeChar(range: string, chars: ReadonlySet<number>): string {
  for (const c of chars) {
    const ch = String.fromCodePoint(c);
    if (/\S/.test(ch) && rangeHas(range, new Set([c]))) return ch;
  }
  return '';
}

/** @font-face of the families and characters in use, with the files embedded as `data:`. */
export async function fontCss(
  families: ReadonlySet<string>,
  chars: ReadonlySet<number>,
): Promise<{ css: string; faces: Face[] }> {
  const jobs: Promise<string>[] = [];
  const faces: Face[] = [];
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const r of [...rules]) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const fam = r.style
        .getPropertyValue('font-family')
        .trim()
        .replace(/^["']|["']$/g, '');
      if (!families.has(fam)) continue;
      const range = r.style.getPropertyValue('unicode-range');
      if (range && !rangeHas(range, chars)) continue;
      const m = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(r.style.getPropertyValue('src'));
      if (!m) continue;
      const url = new URL(m[1] as string, sheet.href ?? document.baseURI).href;
      const style = r.style.getPropertyValue('font-style') || 'normal';
      const weight = r.style.getPropertyValue('font-weight') || '400';
      const ch = probeChar(range, chars);
      if (ch) faces.push({ fam, style, weight: weight.split(' ')[0] as string, ch });
      jobs.push(
        toDataUrl(url).then(
          (d) =>
            `@font-face{font-family:"${fam}";font-style:${style};font-weight:${weight};src:url(${d}) format("woff2");${range ? `unicode-range:${range};` : ''}}`,
        ),
      );
    }
  }
  return { css: (await Promise.all(jobs)).join(''), faces };
}

export const CELL = 16;
/**
 * A strip under the picture, never part of it, with one character in each font. Nothing in it is positioned: WebKit would
 * paint it at the corner of the image instead.
 */
export function probes(faces: readonly Face[], cols: number): HTMLElement {
  const strip = document.createElementNS(NS_HTML, 'div') as HTMLElement;
  strip.setAttribute('style', `width:${cols * CELL}px;height:${Math.ceil(faces.length / cols) * CELL}px;line-height:0`);
  for (const f of faces) {
    const cell = document.createElementNS(NS_HTML, 'div') as HTMLElement;
    cell.setAttribute(
      'style',
      `float:left;width:${CELL}px;height:${CELL}px;overflow:hidden;color:#000;font:${f.style} ${f.weight} 12px/${CELL}px "${f.fam}"`,
    );
    cell.textContent = f.ch;
    strip.append(cell);
  }
  return strip;
}

/**
 * WebKit decodes the fonts of an SVG image after its first draw, and until then their text is not painted: the strip is drawn
 * until every character of it shows. After the three seconds a font may block its text, the fallback has taken its place.
 */
export async function fontsArrived(img: HTMLImageElement, faces: number, cols: number, top: number): Promise<void> {
  const cv = document.createElement('canvas');
  cv.width = cols * CELL;
  cv.height = Math.ceil(faces / cols) * CELL;
  const g = cv.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  for (const end = performance.now() + 4000; performance.now() < end; await new Promise((r) => setTimeout(r, 50))) {
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, -top);
    let shown = 0;
    for (let i = 0; i < faces; i++)
      if (
        g
          .getImageData((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL)
          .data.some((v, k) => k % 4 === 3 && v > 0)
      )
        shown++;
    if (shown === faces) return;
  }
}
