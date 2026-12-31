/** Drawings for this act. The harvest: tree, seed bank, emblem and sheet. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { dayLabel, monthName } from '../../../screens/parts';
import { art, at, bloom, f, fern, grow, leaf, place, rand, roots, seed, sprig, stem } from './flora';
import type { Curve } from './flora.types';
import { monthly, TWIG_LEAVES, commits, spot, month, plate } from './common';

export function yearTree(x: Ctx, wide: boolean): string {
  const months = monthly(x);
  const n = months.length;
  const r = rand(x.b.person.id + 'tree');
  const W = wide ? 1100 : 600;
  const H = wide ? 640 : 800;
  const mid = W / 2;
  const days = x.s['calendar.days'];
  const trunk: Curve = [
    [mid, H],
    [mid - 24, H * 0.66],
    [mid + 26, H * 0.4],
    [mid, H * 0.1],
  ];
  let wood =
    stem(trunk, wide ? 44 : 36, 6) + `<path class="soil" d="M${mid - 190} ${H}Q${mid} ${H - 34} ${mid + 190} ${H}Z"/>`;
  let twigs = '';
  let labels = '';
  months.forEach((m, i) => {
    const s = i % 2 ? 1 : -1;
    const lvl = Math.floor(i / 2);
    const t = 0.2 + (i / Math.max(1, n - 1)) * 0.7;
    const [px, py] = at(trunk, t);
    const reach = (wide ? 450 : 245) * (1 - lvl * 0.075) * (n === 1 ? 0.8 : 1);
    const rise = (wide ? 62 : 90) + lvl * 8;
    const end: [number, number] = [px + s * reach, py - rise];
    const c: Curve = [
      [px, py],
      [px + s * reach * 0.3, py - rise * 0.05],
      [px + s * reach * 0.62, py - rise * 1.15],
      end,
    ];
    wood += stem(c, 13 - lvl, 2);
    const [y, mm] = m.ym.split('-').map(Number) as [number, number];
    const len = new Date(Date.UTC(y, mm, 0)).getUTCDate();
    for (let d = 1; d <= len; d++) {
      const key = `${m.ym}-${String(d).padStart(2, '0')}`;
      const v = days[key] ?? 0;
      if (v <= 0) continue;
      const u = 0.14 + (d / len) * 0.84;
      const [bx, by] = at(c, u);
      const way = d % 2 ? -1 : 1;
      const h = (wide ? 26 : 22) + r() * (wide ? 30 : 28);
      const ex = bx + (r() - 0.5) * 22 + s * 8;
      const ey = by + way * h;
      let leaves = '';
      for (let j = 0; j < Math.min(v, TWIG_LEAVES); j++) {
        const q = 0.3 + (0.7 * (j + 1)) / Math.min(v, TWIG_LEAVES);
        const lx = bx + (ex - bx) * q;
        const ly = by + (ey - by) * q;
        const side = j % 2 ? 1 : -1;
        leaves += place(
          lx,
          ly,
          way * 90 + side * (48 + r() * 30),
          `<path class="${j % 3 ? 'lf' : 'lf2'}" d="M0 0Q8 -6.5 ${wide ? 17 : 18} 0Q8 6.5 0 0Z"/>`,
        );
      }
      twigs += `<g class="day" role="button" aria-label="${esc(`${dayLabel(x.locale, key)} · ${commits(x, v)}`)}" data-d="day:${key}">${grow(`<path class="tw" d="M${f(bx)} ${f(by)}Q${f((bx + ex) / 2 + 6)} ${f((by + ey) / 2)} ${f(ex)} ${f(ey)}"/>${leaves}`, i)}</g>`;
    }
    const sum = months[i]!.v;
    const at2 = spot(W, H, end[0] + s * 6, end[1] - 4);
    labels +=
      sum > 0
        ? `<button type="button" class="bo-tagm" style="${at2}" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${commits(x, sum)}`)}">${month(x, m.ym)}</button>`
        : `<span class="bo-tagm" style="${at2}">${month(x, m.ym)}</span>`;
  });
  return plate(
    W,
    H,
    wood + twigs,
    labels,
    `bo-tree ${wide ? '' : 'tall'}`,
    `role="group" aria-label="${esc(x.t('bo.print.alt'))}"`,
  );
}

/* ───── archetype: the emblem pressed on a great leaf of its own species ───── */
export function greatLeaf(id: string): string {
  const r = rand(id);
  const blade = `<g transform="translate(96 440) rotate(-50)">${grow(leaf(520, 190, { kind: 'ovate', bend: -14 }), 0)}</g>`;
  const stalk = stem(
    [
      [-10, 526],
      [34, 516],
      [62, 484],
      [98, 438],
    ],
    22,
    12,
  );
  const young =
    sprig(
      [
        [40, 520],
        [120, 500],
        [250, 520],
        [330, 455],
      ],
      { leaves: 5, len: 62, w: 19, kind: 'lance', w0: 7, i0: 4 },
      r,
    ) + place(330, 455, -50, grow(bloom(26, 7, r), 10));
  return art('bo-great', 500, 540, stalk + blade + young);
}

/* ───── share: a sheet of the herbarium with the specimen pressed on it ───── */
export function second(x: Ctx): string {
  const r = rand(x.b.person.id + 'second');
  let body = fern(
    [
      [40, 250],
      [120, 190],
      [240, 90],
      [400, 30],
    ],
    15,
    70,
    r,
  );
  for (let i = 0; i < 9; i++)
    body += `<g transform="translate(${f(250 + (i % 3) * 46 + r() * 14)} ${f(160 + Math.floor(i / 3) * 34 + r() * 8)}) rotate(${f(r() * 140 - 70)})">${grow(seed(9, 14), i)}</g>`;
  body += '<rect class="tape" x="-30" y="-9" width="60" height="18" transform="translate(120 188) rotate(52)"/>';
  return art('bo-second bo-specimen-b', 430, 270, body);
}

export function specimen(x: Ctx): string {
  const r = rand(x.b.person.id + 'press');
  const c: Curve = [
    [190, 500],
    [130, 350],
    [250, 210],
    [180, 40],
  ];
  let body = sprig(c, { leaves: 11, len: 112, w: 34, kind: 'ovate', w0: 9, from: 0.2, spread: 50, tip: false }, r);
  body += sprig(
    [at(c, 0.26), [210, 350], [290, 340], [330, 270]],
    { leaves: 5, len: 68, w: 14, kind: 'lance', w0: 4 },
    r,
  );
  body += sprig(
    [at(c, 0.46), [130, 260], [70, 260], [40, 170]],
    { leaves: 5, len: 66, w: 20, kind: 'ovate', w0: 4 },
    r,
  );
  body += place(40, 170, -110, grow(bloom(20, 7, r), 10));
  body +=
    place(180, 40, -100, grow(bloom(34, 10, r), 8)) +
    place(330, 270, -50, grow(bloom(22, 8, r, 'bl two'), 9)) +
    roots(190, 498, 100, 34, 2, r, 5);
  for (const [px, py, a] of [
    [186, 96, -28],
    [176, 410, 22],
    [296, 316, 48],
  ] as const)
    body += `<rect class="tape" x="-34" y="-9" width="68" height="18" transform="translate(${px} ${py}) rotate(${a})"/>`;
  return art('bo-specimen', 400, 540, body);
}
