/** Geometry and engraving strokes shared by the plates of the atlas. All of it is plain SVG markup. */
import type { CoreScreenId } from '../../../screens';
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';

export const f = (v: number): string => (Math.round(v * 100) / 100).toString();

/** A point at `r` from the centre; degrees clockwise from the top. */
export const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};

export const line = (x1: number, y1: number, x2: number, y2: number, cls = '', attrs = ''): string =>
  `<line class="${cls}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"${attrs}/>`;
export const circle = (cx: number, cy: number, r: number, cls = '', attrs = ''): string =>
  `<circle class="${cls}" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"${attrs}/>`;
export const text = (x: number, y: number, content: string, cls = '', attrs = ''): string =>
  `<text class="${cls}" x="${f(x)}" y="${f(y)}"${attrs}>${esc(content)}</text>`;

/** A star of `points` rays, the way catalogues print the bright ones. */
export function star(cx: number, cy: number, r: number, cls = '', points = 4, inner = 0.3, attrs = ''): string {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const [x, y] = polar(cx, cy, i % 2 ? r * inner : r, (i * 180) / points);
    d += `${i ? 'L' : 'M'}${f(x)} ${f(y)}`;
  }
  return `<path class="${cls}" d="${d}Z"${attrs}/>`;
}

/** The marks of a graduated circle: `count` ticks, every `long`-th one longer. */
export function ticks(
  cx: number,
  cy: number,
  r: number,
  count: number,
  len: number,
  long = 0,
  cls = 'cos-tick',
): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const deg = (i * 360) / count;
    const l = long && i % long === 0 ? len * 2 : len;
    const [x1, y1] = polar(cx, cy, r, deg);
    const [x2, y2] = polar(cx, cy, r + l, deg);
    d += `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
  }
  return `<path class="${cls}" d="${d}"/>`;
}

export function roman(n: number): string {
  let out = '';
  let v = n;
  for (const [k, s] of [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ] as const)
    while (v >= k) {
      out += s;
      v -= k;
    }
  return out;
}

export const GREEK = 'αβγδεζηθικλμνξοπρστυ';

/** The order of the plates: the acts of the atlas and the screens of each. */
export const ACTS: { act: string; screens: CoreScreenId[] }[] = [
  { act: 'firmament', screens: ['open', 'calendar', 'commits', 'streak'] },
  { act: 'hours', screens: ['clock', 'chrono'] },
  { act: 'work', screens: ['lines', 'biggest', 'words', 'languages', 'repos', 'pipes'] },
  { act: 'company', screens: ['net', 'reviews'] },
  { act: 'chart', screens: ['growth', 'badges', 'print', 'archetype', 'share'] },
];

/** The number of a plate among those this person has: the atlas never skips one. */
export function plateNo(x: Ctx, id: CoreScreenId): string {
  const mine = ACTS.flatMap((a) => a.screens).filter((s) => s !== 'open' && x.b.slides.includes(s));
  const at = mine.indexOf(id);
  return at < 0 ? '' : roman(at + 1);
}

/** The head of a plate: its number and name between rules, the headline and whatever goes under it. */
export function head(x: Ctx, id: CoreScreenId, say: string, extra = ''): string {
  const no = plateNo(x, id);
  return `<header class="cos-hd cos-in" style="--i:0"><p class="cos-k">${no ? `<b>${no}</b>` : ''}<span>${esc(x.t(`cos.${id}.k`))}</span></p><p class="cos-say say">${say}</p>${extra}</header>`;
}

/** Where a figure lives: it takes the room left and sizes itself to it. */
export const fig = (content: string, cls = ''): string => `<div class="cos-fig ${cls}">${content}</div>`;
export const svg = (viewBox: string, content: string, cls = '', attrs = ' aria-hidden="true"'): string =>
  `<svg class="cos-svg ${cls}" viewBox="${viewBox}"${attrs}>${content}</svg>`;
export const note = (content: string, i = 6, cls = ''): string =>
  `<p class="cos-note cos-in ${cls}" style="--i:${i}">${content}</p>`;
/** A numbered legend; each entry is a button when it has something to show. */
export function legend(
  items: { mark: string; name: string; value: string; key?: string; title?: string }[],
  cls = '',
): string {
  return `<ol class="cos-leg ${cls}" data-rove>${items
    .map((it, i) => {
      const body = `<span class="m">${it.mark}</span><span class="n" title="${esc(it.title ?? it.name)}">${esc(it.name)}</span><span class="v">${it.value}</span>`;
      return `<li class="cos-in" style="--i:${i + 2}">${it.key ? `<button type="button" data-d="${esc(it.key)}">${body}</button>` : `<span>${body}</span>`}</li>`;
    })
    .join('')}</ol>`;
}
