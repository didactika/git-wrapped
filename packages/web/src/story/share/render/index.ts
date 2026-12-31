/*
 * Rasterises a fragment of the DOM to PNG within the security policy of the site. The fragment is copied with the computed
 * styles set on each element, embedded in an SVG with <foreignObject> as a `data:` image and drawn on a canvas.
 * No <style> in the document, no <base>, iframes or eval: the styles travel inside the SVG (which is only an image).
 * The only requests are those for the site's own fonts (`connect-src 'self'`).
 */

/** CSS properties that change how something is painted. With the size computed in pixels, the box stays as on screen. */
const PROPS = [
  'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index', 'float', 'box-sizing', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height', 'aspect-ratio',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
  'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-clip', 'background-origin', 'box-shadow', 'outline',
  'color', 'opacity', 'visibility', 'overflow-x', 'overflow-y', 'clip-path', 'filter', 'backdrop-filter', 'mix-blend-mode', 'isolation', 'mask-image', 'mask-mode', 'mask-size', 'mask-position', 'mask-repeat', 'mask-composite', 'mask-clip', 'mask-origin', 'translate', 'rotate', 'scale', 'transform', 'transform-origin', 'transform-box', 'perspective', 'transform-style', 'backface-visibility',
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant-numeric', 'font-feature-settings', 'font-kerning', 'letter-spacing', 'word-spacing', 'line-height', 'text-align', 'text-transform', 'text-indent',
  'text-decoration-line', 'text-decoration-style', 'text-decoration-color', 'text-decoration-thickness', 'text-underline-offset', 'text-overflow', 'text-shadow', '-webkit-text-stroke-width', '-webkit-text-stroke-color', '-webkit-text-fill-color', '-webkit-line-clamp', '-webkit-box-orient', 'writing-mode', 'hyphens', 'font-variant-ligatures', 'text-wrap', 'white-space', 'word-break', 'overflow-wrap', 'vertical-align', 'direction',
  'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'order', 'align-items', 'align-self', 'align-content', 'justify-content', 'justify-items', 'justify-self', 'gap', 'row-gap', 'column-gap',
  'grid-template-columns', 'grid-template-rows', 'grid-template-areas', 'grid-auto-flow', 'grid-auto-columns', 'grid-auto-rows', 'grid-column-start', 'grid-column-end', 'grid-row-start', 'grid-row-end',
  'object-fit', 'object-position', 'list-style-type', 'cursor',
  'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stop-color', 'stop-opacity', 'text-anchor', 'dominant-baseline', 'paint-order', 'vector-effect', 'rx',
] as const;

const NS_HTML = 'http://www.w3.org/1999/xhtml';
const SKIP_TAG = /^(script|style|link|meta|noscript|template|canvas|video|audio|iframe|object|embed)$/i;

function styleText(cs: CSSStyleDeclaration): string {
  let out = '';
  for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v) out += `${p}:${v};`; }
  return out;
}

/** Text of a computed `content` (`"›"`, `""`, `counter(song)`, `none`), or null if the pseudo-element generates nothing. */
function pseudoText(cs: CSSStyleDeclaration, counters: Map<string, number>): string | null {
  const c = cs.content;
  if (!c || c === 'none' || c === 'normal' || cs.display === 'none') return null;
  const n = /^counter\(([\w-]+)\)$/.exec(c);
  if (n) return String(counters.get(n[1] as string) ?? 0);
  const m = /^"((?:[^"\\]|\\.)*)"$/.exec(c);
  if (!m) return null;
  return (m[1] as string).replace(/\\(?:([0-9a-f]{1,6}) ?|(.))/gi, (_s, hex?: string, ch?: string) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : (ch as string)));
}

interface Walk { families: Set<string>; chars: Set<number>; counters: Map<string, number> }

/** CSS counters are not copied with the computed styles: they are counted while walking, in document order. */
function count(cs: CSSStyleDeclaration, w: Walk): void {
  for (const [prop, step] of [['counter-reset', 0], ['counter-increment', 1]] as const) {
    for (const m of cs.getPropertyValue(prop).matchAll(/([a-z_][\w-]*) (-?\d+)/gi)) w.counters.set(m[1] as string, step ? (w.counters.get(m[1] as string) ?? 0) + Number(m[2]) : Number(m[2]));
  }
}

function copyTree(src: Element, w: Walk): Element | null {
  if (SKIP_TAG.test(src.localName)) return null;
  const dst = src.cloneNode(false) as Element;
  // drop attributes that paint nothing and could trigger behaviour
  for (const a of [...dst.attributes]) if (/^on|^data-|^aria-|^tabindex$|^role$|^id$|^class$|^style$|^name$/i.test(a.name) && !(a.name === 'id')) dst.removeAttribute(a.name);
  const cs = getComputedStyle(src);
  dst.setAttribute('style', styleText(cs));
  count(cs, w);
  const fam = cs.getPropertyValue('font-family'); for (const f of fam.split(',')) w.families.add(f.trim().replace(/^["']|["']$/g, ''));
  const before = pseudoText(getComputedStyle(src, '::before'), w.counters);
  if (before !== null) dst.append(pseudo(src, '::before', before, w));
  for (const n of src.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) { const t = n.textContent ?? ''; for (const ch of t) w.chars.add(ch.codePointAt(0) as number); dst.append(document.createTextNode(t)); }
    else if (n.nodeType === Node.ELEMENT_NODE) { const c = copyTree(n as Element, w); if (c) dst.append(c); }
  }
  const after = pseudoText(getComputedStyle(src, '::after'), w.counters);
  if (after !== null) dst.append(pseudo(src, '::after', after, w));
  if (src instanceof HTMLInputElement || src instanceof HTMLTextAreaElement) dst.setAttribute('value', src.value);
  return dst;
}

function pseudo(src: Element, which: '::before' | '::after', text: string, w: Walk): Element {
  const cs = getComputedStyle(src, which);
  const el = document.createElementNS(NS_HTML, 'span');
  el.setAttribute('style', styleText(cs));
  for (const ch of text) w.chars.add(ch.codePointAt(0) as number);
  if (text) el.append(document.createTextNode(text));
  for (const f of cs.getPropertyValue('font-family').split(',')) w.families.add(f.trim().replace(/^["']|["']$/g, ''));
  return el;
}

/** Does any character used fall in the `unicode-range` of a font face? */
export function rangeHas(range: string, chars: ReadonlySet<number>): boolean {
  if (!range.trim()) return true;
  for (const tok of range.split(',')) {
    const t = tok.trim().replace(/^u\+/i, ''); if (!t) continue;
    let lo: number; let hi: number;
    if (t.includes('?')) { lo = parseInt(t.replace(/\?/g, '0'), 16); hi = parseInt(t.replace(/\?/g, 'f'), 16); }
    else if (t.includes('-')) { const [a, b] = t.split('-'); lo = parseInt(a as string, 16); hi = parseInt(b as string, 16); }
    else lo = hi = parseInt(t, 16);
    if (Number.isNaN(lo) || Number.isNaN(hi)) return true;
    for (const c of chars) if (c >= lo && c <= hi) return true;
  }
  return false;
}

const dataUrls = new Map<string, Promise<string>>();
function toDataUrl(url: string): Promise<string> {
  let p = dataUrls.get(url);
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.blob(); }).then((b) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result as string); f.onerror = () => no(f.error); f.readAsDataURL(b); }));
    p.catch(() => dataUrls.delete(url));
    dataUrls.set(url, p);
  }
  return p;
}

/** A font that travels in the picture, with a character in use that it draws: what shows that it has arrived. */
interface Face { fam: string; style: string; weight: string; ch: string }

/** The first character in use that paints something and that this range covers. */
export function probeChar(range: string, chars: ReadonlySet<number>): string {
  for (const c of chars) { const ch = String.fromCodePoint(c); if (/\S/.test(ch) && rangeHas(range, new Set([c]))) return ch; }
  return '';
}

/** @font-face of the families and characters in use, with the files embedded as `data:`. */
async function fontCss(families: ReadonlySet<string>, chars: ReadonlySet<number>): Promise<{ css: string; faces: Face[] }> {
  const jobs: Promise<string>[] = []; const faces: Face[] = [];
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList; try { rules = sheet.cssRules; } catch { continue; }
    for (const r of [...rules]) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const fam = r.style.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, '');
      if (!families.has(fam)) continue;
      const range = r.style.getPropertyValue('unicode-range');
      if (range && !rangeHas(range, chars)) continue;
      const m = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(r.style.getPropertyValue('src'));
      if (!m) continue;
      const url = new URL(m[1] as string, sheet.href ?? document.baseURI).href;
      const style = r.style.getPropertyValue('font-style') || 'normal'; const weight = r.style.getPropertyValue('font-weight') || '400';
      const ch = probeChar(range, chars); if (ch) faces.push({ fam, style, weight: weight.split(' ')[0] as string, ch });
      jobs.push(toDataUrl(url).then((d) => `@font-face{font-family:"${fam}";font-style:${style};font-weight:${weight};src:url(${d}) format("woff2");${range ? `unicode-range:${range};` : ''}}`));
    }
  }
  return { css: (await Promise.all(jobs)).join(''), faces };
}

const CELL = 16;
/**
 * A strip under the picture, never part of it, with one character in each font. Nothing in it is positioned: WebKit would
 * paint it at the corner of the image instead.
 */
function probes(faces: readonly Face[], cols: number): HTMLElement {
  const strip = document.createElementNS(NS_HTML, 'div') as HTMLElement;
  strip.setAttribute('style', `width:${cols * CELL}px;height:${Math.ceil(faces.length / cols) * CELL}px;line-height:0`);
  for (const f of faces) {
    const cell = document.createElementNS(NS_HTML, 'div') as HTMLElement;
    cell.setAttribute('style', `float:left;width:${CELL}px;height:${CELL}px;overflow:hidden;color:#000;font:${f.style} ${f.weight} 12px/${CELL}px "${f.fam}"`);
    cell.textContent = f.ch; strip.append(cell);
  }
  return strip;
}

/**
 * WebKit decodes the fonts of an SVG image after its first draw, and until then their text is not painted: the strip is drawn
 * until every character of it shows. After the three seconds a font may block its text, the fallback has taken its place.
 */
async function fontsArrived(img: HTMLImageElement, faces: number, cols: number, top: number): Promise<void> {
  const cv = document.createElement('canvas'); cv.width = cols * CELL; cv.height = Math.ceil(faces / cols) * CELL;
  const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return;
  for (const end = performance.now() + 4000; performance.now() < end; await new Promise((r) => setTimeout(r, 50))) {
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, -top);
    let shown = 0;
    for (let i = 0; i < faces; i++) if (g.getImageData((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL, CELL).data.some((v, k) => k % 4 === 3 && v > 0)) shown++;
    if (shown === faces) return;
  }
}

export interface RenderOptions { width: number; height: number; pixelRatio: number }

/** Draws `node` (already placed and sized) into a PNG of `width × pixelRatio` by `height × pixelRatio`. */
export async function toPng(node: HTMLElement, o: RenderOptions): Promise<Blob> {
  const walk: Walk = { families: new Set(), chars: new Set(), counters: new Map() };
  const clone = copyTree(node, walk) as HTMLElement;
  clone.setAttribute('xmlns', NS_HTML);
  const { css, faces } = await fontCss(walk.families, walk.chars);
  const st = document.createElementNS(NS_HTML, 'style'); st.textContent = css; clone.prepend(st);
  const serial = new XMLSerializer(); const xhtml = serial.serializeToString(clone);
  const W = o.width; const H = o.height; const px = o.pixelRatio;
  const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
  const cols = Math.floor(W / CELL); const below = safari ? Math.ceil(faces.length / cols) * CELL : 0;
  const strip = below ? serial.serializeToString(probes(faces, cols)) : '';
  // The image keeps the size it was laid out at and is enlarged when drawn, which draws it anew, sharp. WebKit does not apply a
  // `viewBox` to what is positioned or composited inside a <foreignObject>: it came out at a third of the picture.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + below}"><foreignObject x="0" y="0" width="${W}" height="${H + below}">${xhtml}${strip}</foreignObject></svg>`;
  const img = new Image(); img.decoding = 'sync';
  const loaded = new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('svg image failed')); });
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await loaded;
  const draw = async (): Promise<Blob> => {
    const cv = document.createElement('canvas'); cv.width = Math.round(W * px); cv.height = Math.round(H * px);
    const g = cv.getContext('2d'); if (!g) throw new Error('no canvas');
    g.drawImage(img, 0, 0, cv.width, Math.round((H + below) * px));
    return await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('empty image'))), 'image/png'));
  };
  // Safari starts loading the fonts and images of an SVG on the first draw: it is drawn once for nothing, and the fonts are waited for.
  if (safari) { await draw(); if (faces.length) await fontsArrived(img, faces.length, cols, H); }
  return draw();
}
