/** CSS properties that change how something is painted. With the size computed in pixels, the box stays as on screen. */
const PROPS = [
  'display',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'z-index',
  'float',
  'box-sizing',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'aspect-ratio',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-top-style',
  'border-right-style',
  'border-bottom-style',
  'border-left-style',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-right-radius',
  'border-bottom-left-radius',
  'background-color',
  'background-image',
  'background-size',
  'background-position',
  'background-repeat',
  'background-clip',
  'background-origin',
  'box-shadow',
  'outline',
  'color',
  'opacity',
  'visibility',
  'overflow-x',
  'overflow-y',
  'clip-path',
  'filter',
  'backdrop-filter',
  'mix-blend-mode',
  'isolation',
  'mask-image',
  'mask-mode',
  'mask-size',
  'mask-position',
  'mask-repeat',
  'mask-composite',
  'mask-clip',
  'mask-origin',
  'translate',
  'rotate',
  'scale',
  'transform',
  'transform-origin',
  'transform-box',
  'perspective',
  'transform-style',
  'backface-visibility',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant-numeric',
  'font-feature-settings',
  'font-kerning',
  'letter-spacing',
  'word-spacing',
  'line-height',
  'text-align',
  'text-transform',
  'text-indent',
  'text-decoration-line',
  'text-decoration-style',
  'text-decoration-color',
  'text-decoration-thickness',
  'text-underline-offset',
  'text-overflow',
  'text-shadow',
  '-webkit-text-stroke-width',
  '-webkit-text-stroke-color',
  '-webkit-text-fill-color',
  '-webkit-line-clamp',
  '-webkit-box-orient',
  'writing-mode',
  'hyphens',
  'font-variant-ligatures',
  'text-wrap',
  'white-space',
  'word-break',
  'overflow-wrap',
  'vertical-align',
  'direction',
  'flex-direction',
  'flex-wrap',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'order',
  'align-items',
  'align-self',
  'align-content',
  'justify-content',
  'justify-items',
  'justify-self',
  'gap',
  'row-gap',
  'column-gap',
  'grid-template-columns',
  'grid-template-rows',
  'grid-template-areas',
  'grid-auto-flow',
  'grid-auto-columns',
  'grid-auto-rows',
  'grid-column-start',
  'grid-column-end',
  'grid-row-start',
  'grid-row-end',
  'object-fit',
  'object-position',
  'list-style-type',
  'cursor',
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stop-color',
  'stop-opacity',
  'text-anchor',
  'dominant-baseline',
  'paint-order',
  'vector-effect',
  'rx',
] as const;

export const NS_HTML = 'http://www.w3.org/1999/xhtml';
const SKIP_TAG = /^(script|style|link|meta|noscript|template|canvas|video|audio|iframe|object|embed)$/i;

function styleText(cs: CSSStyleDeclaration): string {
  let out = '';
  for (const p of PROPS) {
    const v = cs.getPropertyValue(p);
    if (v) out += `${p}:${v};`;
  }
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
  return (m[1] as string).replace(/\\(?:([0-9a-f]{1,6}) ?|(.))/gi, (_s, hex?: string, ch?: string) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : (ch as string),
  );
}

export interface Walk {
  families: Set<string>;
  chars: Set<number>;
  counters: Map<string, number>;
}

/** CSS counters are not copied with the computed styles: they are counted while walking, in document order. */
function count(cs: CSSStyleDeclaration, w: Walk): void {
  for (const [prop, step] of [
    ['counter-reset', 0],
    ['counter-increment', 1],
  ] as const) {
    for (const m of cs.getPropertyValue(prop).matchAll(/([a-z_][\w-]*) (-?\d+)/gi))
      w.counters.set(m[1] as string, step ? (w.counters.get(m[1] as string) ?? 0) + Number(m[2]) : Number(m[2]));
  }
}

export function copyTree(src: Element, w: Walk): Element | null {
  if (SKIP_TAG.test(src.localName)) return null;
  const dst = src.cloneNode(false) as Element;
  // drop attributes that paint nothing and could trigger behaviour
  for (const a of [...dst.attributes])
    if (/^on|^data-|^aria-|^tabindex$|^role$|^id$|^class$|^style$|^name$/i.test(a.name) && !(a.name === 'id'))
      dst.removeAttribute(a.name);
  const cs = getComputedStyle(src);
  dst.setAttribute('style', styleText(cs));
  count(cs, w);
  const fam = cs.getPropertyValue('font-family');
  for (const f of fam.split(',')) w.families.add(f.trim().replace(/^["']|["']$/g, ''));
  const before = pseudoText(getComputedStyle(src, '::before'), w.counters);
  if (before !== null) dst.append(pseudo(src, '::before', before, w));
  for (const n of src.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n.textContent ?? '';
      for (const ch of t) w.chars.add(ch.codePointAt(0) as number);
      dst.append(document.createTextNode(t));
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      const c = copyTree(n as Element, w);
      if (c) dst.append(c);
    }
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
