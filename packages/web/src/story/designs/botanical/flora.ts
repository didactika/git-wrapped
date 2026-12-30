/**
 * The plants of the herbarium, drawn in SVG from numbers alone: the same data gives the same plant. Colours are classes
 * the style sheet fills (`lf`, `lf2`, `vn`, `st`, `bl`, `rt`), so each screen's ground tints them.
 */
import { rng, hashStr } from '../../util';

export type Rand = () => number;
export const rand = (seed: string): Rand => rng(hashStr(seed));
export const f = (v: number): string => (Math.round(v * 10) / 10).toString();

export type Pt = [number, number];
/** A cubic curve: a stem, a root, a vein. */
export type Curve = [Pt, Pt, Pt, Pt];

export function at([a, b, c, d]: Curve, t: number): Pt {
  const u = 1 - t;
  return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]];
}
/** Direction of the curve at `t`, in degrees. */
export function tangent(c: Curve, t: number): number {
  const [x0, y0] = at(c, Math.max(0, t - 0.02)); const [x1, y1] = at(c, Math.min(1, t + 0.02));
  return (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
}

/** A stem as a solid shape that thins from `w0` to `w1`. */
export function stem(c: Curve, w0: number, w1: number, cls = 'st'): string {
  const left: string[] = []; const right: string[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18; const [x, y] = at(c, t); const a = (tangent(c, t) * Math.PI) / 180; const w = (w0 + (w1 - w0) * t) / 2;
    left.push(`${f(x - Math.sin(a) * w)} ${f(y + Math.cos(a) * w)}`);
    right.push(`${f(x + Math.sin(a) * w)} ${f(y - Math.cos(a) * w)}`);
  }
  return `<path class="${cls}" d="M${left.join('L')}L${right.reverse().join('L')}Z"/>`;
}
export const line = (c: Curve, cls: string, extra = ''): string =>
  `<path class="${cls}" d="M${f(c[0][0])} ${f(c[0][1])}C${f(c[1][0])} ${f(c[1][1])} ${f(c[2][0])} ${f(c[2][1])} ${f(c[3][0])} ${f(c[3][1])}"${extra}/>`;

export type Kind = 'lance' | 'ovate' | 'round' | 'serrate' | 'oak' | 'heart';
const SHAPE: Record<Kind, [number, number]> = { lance: [0.85, 1.15], ovate: [0.7, 0.85], round: [0.9, 0.55], serrate: [0.75, 0.95], oak: [1, 0.8], heart: [0.5, 0.8] };

/** Half the width of a leaf at `t` of its length (0 at the stalk, 1 at the tip). */
function halfWidth(kind: Kind, t: number, w: number): number {
  const [p, q] = SHAPE[kind];
  let v = w * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, p))), q);
  if (kind === 'serrate') v *= 1 + 0.12 * ((t * 11) % 1) - 0.06;
  if (kind === 'oak') v *= 0.82 + 0.3 * Math.abs(Math.sin(t * Math.PI * 4));
  if (kind === 'heart') v *= 1 - 0.25 * t * t;
  return v;
}

export interface LeafOpts { kind?: Kind; /** Sideways bend of the midrib. */ bend?: number; /** Veins and engraved hatching; off for tiny leaves. */ detail?: boolean; cls?: string }

/** A leaf from the origin along +x: two halves of two tones, its midrib, side veins and the fine strokes of an engraving. */
export function leaf(len: number, w: number, o: LeafOpts = {}): string {
  const kind = o.kind ?? 'ovate'; const bend = o.bend ?? len * 0.06; const detail = o.detail ?? true;
  const mid = (t: number): number => bend * Math.sin(Math.PI * t);
  const steps = Math.max(kind === 'oak' || kind === 'serrate' ? 26 : 12, Math.round(len / 12));
  const side = (s: 1 | -1): string => {
    let d = '';
    for (let i = 1; i <= steps; i++) { const t = i / steps; d += `L${f(t * len)} ${f(mid(t) + s * halfWidth(kind, t, w))}`; }
    return d;
  };
  const spine = (): string => { let d = ''; for (let i = 5; i >= 0; i--) { const t = i / 6; d += `L${f(t * len)} ${f(mid(t))}`; } return d; };
  let out = `<path class="lf" d="M0 0${side(-1)}${spine()}Z"/><path class="lf2" d="M0 0${side(1)}${spine()}Z"/>`;
  if (!detail) return `<g class="${o.cls ?? 'leaf'}">${out}<path class="vn" d="M0 0Q${f(len / 2)} ${f(bend * 2)} ${f(len * 0.92)} ${f(mid(0.92))}"/></g>`;
  let veins = `M0 0Q${f(len / 2)} ${f(bend * 2)} ${f(len * 0.95)} ${f(mid(0.95))}`;
  const n = Math.max(3, Math.round(len / 13));
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1.2); const u = Math.min(0.96, t + 0.17);
    for (const s of [-1, 1] as const) veins += `M${f(t * len)} ${f(mid(t))}Q${f((t + 0.09) * len)} ${f(mid(t) + s * halfWidth(kind, t, w) * 0.45)} ${f(u * len)} ${f(mid(u) + s * halfWidth(kind, u, w) * 0.86)}`;
  }
  let hatch = '';
  for (let i = 1; i <= n * 2; i++) {
    const t = 0.08 + (i / (n * 2 + 1)) * 0.76; const h = halfWidth(kind, t + 0.05, w);
    hatch += `M${f((t + 0.02) * len)} ${f(mid(t) + h * 0.5)}L${f((t + 0.07) * len)} ${f(mid(t + 0.07) + h * 0.82)}`;
  }
  out += `<path class="eg" d="${hatch}"/><path class="vn" d="${veins}"/>`;
  return `<g class="${o.cls ?? 'leaf'}">${out}</g>`;
}

/** Puts a drawing made at the origin in its place. */
export const place = (x: number, y: number, angle: number, body: string, scale = 1): string =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)})${scale === 1 ? '' : ` scale(${f(scale)})`}">${body}</g>`;
/** A part that grows from its own origin when the screen arrives, `i` setting its turn. */
export const grow = (body: string, i: number): string => `<g class="bo-gr" style="--i:${Math.round(i)}">${body}</g>`;

export interface SprigOpts { leaves: number; len: number; w: number; kind?: Kind; w0?: number; spread?: number; detail?: boolean; from?: number; i0?: number; tip?: boolean }

/** A branch along a curve, its leaves alternating from side to side and shrinking towards the tip. */
export function sprig(c: Curve, o: SprigOpts, r: Rand): string {
  let out = stem(c, o.w0 ?? 5, 1.2);
  const from = o.from ?? 0.14; const spread = o.spread ?? 52;
  for (let i = 0; i < o.leaves; i++) {
    const t = from + ((0.96 - from) * i) / Math.max(1, o.leaves - 1); const [x, y] = at(c, t);
    const s = i % 2 ? 1 : -1; const k = 1 - 0.38 * t + (r() - 0.5) * 0.16;
    out += place(x, y, tangent(c, t) + s * (spread + (r() - 0.5) * 18), grow(leaf(o.len * k, o.w * k, { kind: o.kind, detail: o.detail, bend: s * -o.len * 0.07 }), (o.i0 ?? 0) + i));
  }
  if (o.tip ?? true) { const [x, y] = at(c, 1); out += place(x, y, tangent(c, 1), grow(leaf(o.len * 0.6, o.w * 0.55, { kind: o.kind, detail: o.detail }), (o.i0 ?? 0) + o.leaves)); }
  return out;
}

/** A frond: a rachis with paired pinnae, each a narrow toothed leaf. */
export function fern(c: Curve, pairs: number, len: number, r: Rand, i0 = 0): string {
  let out = stem(c, 6, 1);
  for (let i = 0; i < pairs; i++) {
    const t = 0.08 + (0.9 * i) / pairs; const [x, y] = at(c, t); const k = (1 - t * 0.75) * (0.9 + r() * 0.2);
    for (const s of [-1, 1]) out += place(x, y, tangent(c, t) + s * 68, grow(leaf(len * k, len * k * 0.17, { kind: 'serrate', detail: false, bend: s * -len * 0.06 }), i0 + i));
  }
  return out;
}

/** A flower seen from above: petals, a second ring of them and the grains of its heart. */
export function bloom(radius: number, petals: number, r: Rand, cls = 'bl'): string {
  let out = '';
  const petal = (a: number, len: number, extra: string) => `<g transform="rotate(${f(a)})"><path class="${extra}" d="M0 0C${f(len * 0.3)} ${f(-len * 0.34)} ${f(len * 0.9)} ${f(-len * 0.3)} ${f(len)} 0C${f(len * 0.9)} ${f(len * 0.3)} ${f(len * 0.3)} ${f(len * 0.34)} 0 0Z"/><path class="vn" d="M${f(len * 0.2)} 0H${f(len * 0.82)}"/></g>`;
  for (let i = 0; i < petals; i++) out += petal((360 * i) / petals + r() * 6, radius * (0.92 + r() * 0.12), cls);
  for (let i = 0; i < petals; i++) out += petal((360 * (i + 0.5)) / petals, radius * 0.6, cls + ' in');
  out += `<circle class="ct" r="${f(radius * 0.24)}"/>`;
  for (let i = 1; i <= 14; i++) { const a = i * 2.39996; const d = radius * 0.05 * Math.sqrt(i) * 1.1; out += `<circle class="pl" cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" r="${f(radius * 0.028)}"/>`; }
  return out;
}

/** Roots that fork and thin as they go down. */
export function roots(x: number, y: number, angle: number, len: number, depth: number, r: Rand, w = 5): string {
  const a = (angle * Math.PI) / 180; const x1 = x + Math.cos(a) * len; const y1 = y + Math.sin(a) * len;
  const mx = x + Math.cos(a + (r() - 0.5) * 0.9) * len * 0.55; const my = y + Math.sin(a + (r() - 0.5) * 0.9) * len * 0.55;
  let out = `<path class="rt" stroke-width="${f(w)}" d="M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}"/>`;
  if (depth > 0) {
    out += roots(x1, y1, angle - 24 - r() * 22, len * (0.62 + r() * 0.2), depth - 1, r, w * 0.62);
    out += roots(x1, y1, angle + 20 + r() * 22, len * (0.55 + r() * 0.24), depth - 1, r, w * 0.62);
    out += roots(mx, my, angle + (r() < 0.5 ? -55 : 55), len * 0.4, depth - 1, r, w * 0.4);
  }
  return out;
}

/** A seed with its crease, standing on its narrow end. */
export const seed = (rx: number, ry: number, cls = 'sd'): string =>
  `<path class="${cls}" d="M0 ${f(-ry)}C${f(rx * 1.25)} ${f(-ry * 0.7)} ${f(rx * 1.1)} ${f(ry)} 0 ${f(ry)}C${f(-rx * 1.1)} ${f(ry)} ${f(-rx * 1.25)} ${f(-ry * 0.7)} 0 ${f(-ry)}Z"/><path class="vn" d="M0 ${f(-ry * 0.75)}Q${f(rx * 0.45)} 0 0 ${f(ry * 0.75)}"/>`;

/** A ring of a trunk: a circle that wobbles a little, as wood does. */
export function ring(cx: number, cy: number, radius: number, wob: number, r: Rand): string {
  const p1 = r() * 6.28; const p2 = r() * 6.28; let d = '';
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2; const k = radius * (1 + wob * (Math.sin(a * 3 + p1) * 0.6 + Math.sin(a * 5 + p2) * 0.4));
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * k)} ${f(cy + Math.sin(a) * k)}`;
  }
  return d + 'Z';
}

/** An `<svg>` that only decorates, fitted to one side of its box. */
export const art = (cls: string, w: number, h: number, body: string, fit = 'xMidYMid meet'): string =>
  `<svg class="${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="${fit}" aria-hidden="true">${body}</svg>`;
