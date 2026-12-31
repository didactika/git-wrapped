/** Drawings for this act. The work. */
import type { Stats } from '@git-wrapped/core';
import { esc, hashStr, rng } from '../../../shared/util';
import type { Ctx } from '../../../shared/ctx';
import { circle, f, line, polar, star, svg } from './kit';
import { spot, total } from './common';

/** A balance of the Scales: the heavier pan hangs lower. */
export function balance(x: Ctx): string {
  const a = x.s['volume.additions'];
  const d = x.s['volume.deletions'];
  const sum = Math.max(1, a + d);
  const tilt = ((d - a) / sum) * 17;
  const rad = (tilt * Math.PI) / 180;
  const L = 40;
  const end = (side: -1 | 1) => [60 + side * L * Math.cos(rad), 22 + side * L * Math.sin(rad)] as const;
  const pan = (side: -1 | 1, value: number, filled: boolean) => {
    const [px, py] = end(side);
    const by = py + 34;
    let load = '';
    const n = value > 0 ? Math.max(1, Math.round((value / Math.max(a, d, 1)) * 15)) : 0;
    let k = 0;
    for (const row of [5, 4, 3, 2, 1]) {
      for (let i = 0; i < row && k < n; i++, k++) {
        const sx = px - (row - 1) * 2.7 + i * 5.4;
        const sy = by - 3 - (5 - row) * 4.6;
        load += filled ? star(sx, sy, 3, 'cos-dot hi', 4, 0.36) : circle(sx, sy, 1.9, 'cos-ln bold');
      }
    }
    return `<g class="cos-hang">${circle(px, py, 1.4, 'cos-dot')}${line(px, py, px - 16, by, 'cos-ln')}${line(px, py, px + 16, by, 'cos-ln')}<path class="cos-ln bold" d="M${f(px - 17)} ${f(by)}Q${f(px)} ${f(by + 11)} ${f(px + 17)} ${f(by)}Z"/><g class="cos-rise" style="--i:4">${load}</g></g>`;
  };
  let scale = '';
  for (let i = -6; i <= 6; i++) {
    const [ax, ay] = polar(60, 22, 17, i * 4.5);
    const [bx, by] = polar(60, 22, i % 3 ? 19 : 20.6, i * 4.5);
    scale += line(ax, ay, bx, by, 'cos-tick');
  }
  const [lx, ly] = end(-1);
  const [rx, ry] = end(1);
  const stand =
    line(60, 22, 60, 84, 'cos-ln bold') +
    line(57.6, 30, 57.6, 82, 'cos-ln') +
    line(62.4, 30, 62.4, 82, 'cos-ln') +
    `<path class="cos-ln bold" d="M42 90Q60 78 78 90Z"/>` +
    line(36, 90, 84, 90, 'cos-ln');
  const beam = `<g class="cos-beam">${line(lx, ly, rx, ry, 'cos-ln heavy')}</g>`;
  return svg(
    '0 0 120 94',
    `${stand}${scale}${pan(-1, a, true)}${pan(1, d, false)}${beam}<g>${line(60, 22, ...polar(60, 22, 16, tilt), 'cos-ln hi bold')}${star(...polar(60, 22, 14.5, tilt), 3.4, 'cos-dot hi', 4, 0.3)}</g>${circle(60, 22, 3, 'cos-knock')}${circle(60, 22, 1, 'cos-dot')}`,
  );
}

/** A comet whose tail carries what the commit added (solid) and took away (broken). */
export function comet(x: Ctx, g: NonNullable<Stats['code.biggest']>): string {
  const sum = Math.max(1, g.additions + g.deletions);
  const solid = Math.max(1, Math.min(13, Math.round((g.additions / sum) * 14)));
  const hx = 26;
  const hy = 58;
  let tail = '';
  for (let i = 0; i < 14; i++) {
    const t = i / 13 - 0.5;
    const ex = 116 - Math.abs(t) * 26 - (i % 3) * 3;
    const ey = 16 + t * 46;
    tail += `<path class="cos-ln ${i < solid ? 'hi' : 'dash'}" d="M${f(hx + 3)} ${f(hy - 2 + t * 9)}Q${f(64 + t * 6)} ${f(hy - 26 + t * 30)} ${f(ex)} ${f(ey)}"/>`;
  }
  const r = rng(hashStr(g.sha));
  let bits = '';
  for (let i = 0; i < Math.min(40, g.files); i++) {
    const t = r();
    const px = 40 + t * 70;
    const py = hy - 8 - t * 40 + (r() - 0.5) * (8 + t * 30);
    bits += star(px, py, 1 + r() * 1.3, 'cos-dot cos-tw', 4, 0.3, ` style="--i:${i % 9}"`);
  }
  let coma = '';
  for (const k of [7.5, 10.5, 14]) coma += circle(hx, hy, k, k === 7.5 ? 'cos-ln bold' : 'cos-ln faint');
  const body =
    circle(hx, hy, 14, 'cos-hit') +
    coma +
    star(hx, hy, 13, 'cos-dot', 8, 0.18) +
    circle(hx, hy, 4.6, 'cos-sun') +
    circle(hx, hy, 4.6, 'cos-ln bold');
  let sky = '';
  for (const [a, b] of [
    [14, 20],
    [34, 12],
    [96, 62],
    [110, 46],
    [60, 70],
    [82, 74],
    [10, 40],
  ])
    sky += star(a!, b!, 1.7, 'cos-dot', 4, 0.26);
  return svg(
    '0 0 120 80',
    `<g class="cos-fly">${tail}${bits}${spot(x, 'commit:biggest', g.message, body)}</g>${sky}`,
    '',
    ' role="group" aria-label="' + esc(x.t('slide.biggest')) + '"',
  );
}

/** Squarified split of the plate among shares, so no region of the sky ends up a sliver. */
export function regions(
  parts: number[],
  x: number,
  y: number,
  w: number,
  h: number,
): [number, number, number, number][] {
  if (parts.length <= 1) return parts.length ? [[x, y, w, h]] : [];
  const sum = total(parts);
  let k = 1;
  let acc = parts[0]!;
  while (k < parts.length - 1 && Math.abs(acc + parts[k]! - sum / 2) < Math.abs(acc - sum / 2)) acc += parts[k++]!;
  const share = acc / sum;
  const a = parts.slice(0, k);
  const b = parts.slice(k);
  return w >= h
    ? [...regions(a, x, y, w * share, h), ...regions(b, x + w * share, y, w * (1 - share), h)]
    : [...regions(a, x, y, w, h * share), ...regions(b, x, y + h * share, w, h * (1 - share))];
}
