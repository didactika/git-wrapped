/** What the screens of several acts share. */
import type { Ctx } from '../../../shared/ctx';
import { esc, rv } from '../../../shared/util';
import { art, fern, rand, sprig } from '../art/flora';
import type { Curve, Kind } from '../art/flora.types';

export const plural = (n: number, key: string): string => `${key}_${n === 1 ? 'one' : 'other'}`;

/** The heading of a plate: a ruled caption and a headline in two hands. */
export const head = (x: Ctx, key: string, first: string, second: string): string =>
  `<p class="bo-k fi"><span>${esc(x.t(key))}</span></p><h4 class="say bo-h">${rv(esc(first), 0)}${second ? rv(`<em>${esc(second)}</em>`, 1) : ''}</h4>`;

/** The two drawings of a screen: one for a phone held upright, one for a wide stage. */
export const both = (narrow: string, wide: string): string =>
  `<div class="bo-n">${narrow}</div><div class="bo-w">${wide}</div>`;

/** A plant that grows in from a corner, the size of its box. Only decoration. */
export function corner(name: string, kind: Kind | 'fern', cls: string): string {
  const r = rand(name);
  let body = '';
  const curves: Curve[] = [
    [
      [-10, 410],
      [60, 300],
      [50, 150],
      [150, 40],
    ],
    [
      [-10, 410],
      [90, 360],
      [210, 340],
      [350, 270],
    ],
    [
      [-10, 410],
      [20, 330],
      [110, 270],
      [220, 220],
    ],
  ];
  curves.forEach((c, i) => {
    body +=
      kind === 'fern'
        ? fern(c, 13, 92 - i * 16, r, i * 3)
        : sprig(
            c,
            {
              leaves: 7 - i,
              len: kind === 'lance' ? 120 - i * 14 : 98 - i * 12,
              w: kind === 'lance' ? 19 : kind === 'round' ? 44 : 34,
              kind,
              w0: 7 - i,
              i0: i * 3,
            },
            r,
          );
  });
  return art(`bo-corner ${cls}`, 400, 400, body, 'xMinYMax meet');
}

/** A card pasted on the sheet, its fields written by hand on ruled lines. */
export const card = (rows: [string, string, string?][], extra = ''): string =>
  `<dl class="bo-card fi" style="--i:5">${extra}${rows.map(([k, v, cls]) => `<div${cls ? ` class="${cls}"` : ''}><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
