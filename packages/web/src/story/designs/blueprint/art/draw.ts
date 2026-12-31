/** The drafting vocabulary of the design: pure markup, no data of its own. */
import { rv, esc } from '../../../shared/util';

export const fx = (v: number): string => (Math.round(v * 100) / 100).toString();

/** The sheet label: a section mark and the name of the drawing. */
export const sheet = (label: string): string =>
  `<p class="bp-k fi"><i aria-hidden="true"></i><span>${esc(label)}</span></p>`;

/** A headline lettered in two weights. The classes `say` lets the player shrink a long word to fit. */
export const title = (light: string, bold: string): string =>
  `<h4 class="say bp-h">${rv(esc(light), 0)}${bold ? rv(`<b>${esc(bold)}</b>`, 1) : ''}</h4>`;

/** A dimension line with its figure in the middle. `v` turns it upright. */
export const dim = (label: string, v = false, cls = ''): string =>
  `<div class="bp-dim${v ? ' v' : ''}${cls ? ' ' + cls : ''}"><span>${label}</span></div>`;

export const svg = (w: number, h: number, body: string, cls: string, attrs = ''): string =>
  `<svg class="${cls}" viewBox="0 0 ${w} ${h}" ${attrs || 'aria-hidden="true"'}>${body}</svg>`;

/** A 45° section hatch. Ids are per screen, so that each one stands on its own when it is drawn as an image. */
export const hatch = (id: string, gap = 5, angle = 45): string =>
  `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><line class="bp-hl" x1="0" y1="0" x2="0" y2="${gap}"/></pattern>`;

/** The revision cloud: a ring of arcs around a box. */
export function cloud(x: number, y: number, w: number, h: number, r = 5): string {
  const side = (x1: number, y1: number, x2: number, y2: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / (r * 1.7)));
    let out = '';
    for (let i = 1; i <= n; i++) {
      const px = x1 + ((x2 - x1) * i) / n;
      const py = y1 + ((y2 - y1) * i) / n;
      out += `A${r} ${r} 0 0 1 ${fx(px)} ${fx(py)}`;
    }
    return out;
  };
  return `<path class="bp-cloud" d="M${fx(x)} ${fx(y)}${side(x, y, x + w, y)}${side(x + w, y, x + w, y + h)}${side(x + w, y + h, x, y + h)}${side(x, y + h, x, y)}Z"/>`;
}

const COS = Math.cos(Math.PI / 6);
/** Axonometric projection: x runs down to the right, y down to the left, z up. */
export const iso = (x: number, y: number, z: number): string => `${fx((x - y) * COS)} ${fx((x + y) / 2 - z)}`;

/** The three faces one sees of a box standing at (x, y, z). */
export function prism(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
): { left: string; right: string; top: string } {
  const t = z + h;
  const X = x + w;
  const Y = y + d;
  return {
    left: `M${iso(x, Y, z)}L${iso(X, Y, z)}L${iso(X, Y, t)}L${iso(x, Y, t)}Z`,
    right: `M${iso(X, Y, z)}L${iso(X, y, z)}L${iso(X, y, t)}L${iso(X, Y, t)}Z`,
    top: `M${iso(x, y, t)}L${iso(X, y, t)}L${iso(X, Y, t)}L${iso(x, Y, t)}Z`,
  };
}
