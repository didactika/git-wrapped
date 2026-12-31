/** Drawings for this act. The sprout: climbing plant, trunk, stems and roots. */
import type { Stats } from '@git-wrapped/core';
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { dd, monthName } from '../../../screens/parts';
import { at, bloom, f, grow, leaf, place, rand, ring, roots, seed, sprig, stem } from './flora';
import type { Curve } from './flora.types';
import { monthly, spot, month, plate, commits } from './common';

/* ───── the opening: a climbing plant with a leaf for every month ───── */
export function yearPlant(x: Ctx): string {
  const months = monthly(x);
  const max = Math.max(1, ...months.map((m) => m.v));
  const r = rand(x.b.person.id + 'open');
  const W = 600;
  const H = 640;
  const trunk: Curve = [
    [300, 650],
    [235, 450],
    [375, 270],
    [295, 50],
  ];
  let body = stem(trunk, 16, 3);
  let labels = '';
  const n = months.length;
  months.forEach((m, i) => {
    const t = 0.09 + (i / Math.max(1, n - 1)) * 0.86;
    const [px, py] = at(trunk, t);
    const s = i % 2 ? 1 : -1;
    const k = m.v ? 0.3 + 0.7 * Math.sqrt(m.v / max) : 0;
    const len = m.v ? 70 + 130 * k : 40;
    const angle = (s > 0 ? -24 : -156) + (r() - 0.5) * 12;
    body += place(
      px,
      py,
      angle,
      grow(
        m.v
          ? leaf(len, len * 0.27, { kind: 'ovate', bend: s * -len * 0.08 })
          : `<path class="st thin" d="M0 0Q20 -6 40 0"/><circle class="bud" cx="40" r="6"/>`,
        i,
      ),
    );
    const a = (angle * Math.PI) / 180;
    const tx = px + Math.cos(a) * (len + 34);
    const ty = py + Math.sin(a) * (len + 34);
    labels += `<span class="bo-tagm fi" style="${spot(W, H, tx, ty)};--i:${i}">${month(x, m.ym)}</span>`;
  });
  body += place(295, 50, -96, grow(bloom(34, 8, r), n));
  return plate(W, H, body, labels, 'bo-year');
}

/* ───── growth: the cut of a trunk, its heart the first half and its sapwood the second ───── */
export function trunkCut(x: Ctx, g: NonNullable<Stats['growth']>): string {
  const r = rand(x.b.person.id + 'trunk');
  const a = g.first.commits;
  const b = g.second.commits;
  const total = Math.max(1, a + b);
  const R = 430;
  const inner = R * Math.max(0.24, Math.min(0.93, Math.sqrt(a / total)));
  let body = `<path class="bark" d="${ring(500, 500, R + 46, 0.022, r)}"/><path class="sap" d="${ring(500, 500, R, 0.018, r)}"/>`;
  for (let i = 1; i < 7; i++)
    body += `<path class="yr out" d="${ring(500, 500, inner + ((R - inner) * i) / 7, 0.018, r)}"/>`;
  body += `<path class="heart" d="${ring(500, 500, inner, 0.024, r)}"/>`;
  for (let i = 1; i < 7; i++)
    body += `<path class="yr" d="${ring(500 - (7 - i) * 3, 500 + (7 - i) * 2, (inner * i) / 7, 0.03, r)}"/>`;
  let rays = '';
  for (let i = 0; i < 44; i++) {
    const an = (i / 44) * Math.PI * 2 + r() * 0.1;
    const d0 = 30 + r() * 120;
    const d1 = d0 + 60 + r() * (R - d0 - 70);
    rays += `M${f(500 + Math.cos(an) * d0)} ${f(500 + Math.sin(an) * d0)}L${f(500 + Math.cos(an) * d1)} ${f(500 + Math.sin(an) * d1)}`;
  }
  let bark = '';
  for (let i = 0; i < 90; i++) {
    const an = (i / 90) * Math.PI * 2 + r() * 0.05;
    bark += `M${f(500 + Math.cos(an) * (R + 8))} ${f(500 + Math.sin(an) * (R + 8))}L${f(500 + Math.cos(an + 0.02) * (R + 34 + r() * 10))} ${f(500 + Math.sin(an + 0.02) * (R + 34 + r() * 10))}`;
  }
  let checks = '';
  for (const [an, depth] of [
    [-0.35, 0.34],
    [2.3, 0.22],
  ] as const) {
    const p = (a: number, d: number) => `${f(500 + Math.cos(a) * d)} ${f(500 + Math.sin(a) * d)}`;
    checks += `M${p(an - 0.04, R + 40)}L${p(an + 0.012, R * (1 - depth * 0.5))}L${p(an - 0.006, R * (1 - depth))}L${p(an + 0.02, R * (1 - depth * 0.4))}L${p(an + 0.05, R + 40)}Z`;
  }
  body += `<path class="ray" d="${rays}"/><path class="ray bk" d="${bark}"/><path class="crack" d="${checks}"/><circle class="pith" cx="500" cy="500" r="9"/><path class="mark" d="${ring(500, 500, inner, 0.024, rand(x.b.person.id + 'mark'))}"/>`;
  return `<svg class="bo-trunk" viewBox="0 0 1000 1000" aria-hidden="true"${dd(x, 'growth:commits')}><g class="spin">${body}</g></svg>`;
}

/* ───── commits: a stem per month rising from the soil ───── */
export function stems(x: Ctx): string {
  const months = monthly(x);
  const max = Math.max(1, ...months.map((m) => m.v));
  return months
    .map((m, i) => {
      const r = rand(x.b.person.id + m.ym);
      const k = m.v / max;
      const top = 232 - (m.v ? 34 + 176 * k : 0);
      let body = '';
      if (m.v) {
        const c: Curve = [
          [40, 240],
          [26 + r() * 20, 240 - (240 - top) * 0.34],
          [52 - r() * 20, 240 - (240 - top) * 0.7],
          [40, top],
        ];
        body = stem(c, 4.6, 1.4);
        const n = 3 + Math.round(10 * k);
        for (let j = 0; j < n; j++) {
          const t = 0.1 + (j / n) * 0.82;
          const [px, py] = at(c, t);
          const s = j % 2 ? 1 : -1;
          body += place(
            px,
            py,
            s > 0 ? -28 - r() * 16 : -152 + r() * 16,
            grow(leaf(40 - 10 * t, 13 - 3 * t, { kind: 'lance', detail: false, bend: s * -3 }), i + j / 3),
          );
        }
        body +=
          m.v === max
            ? place(40, top, -90, grow(bloom(17, 7, r), i + 4))
            : place(40, top, -90, grow(leaf(22, 6, { detail: false }), i + 4));
      } else body = `<g transform="translate(40 233)">${seed(6, 8)}</g>`;
      const inner = `<svg viewBox="0 0 80 244" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${body}</svg><b>${month(x, m.ym)}</b><em>${x.n(m.v)}</em>`;
      return m.v > 0
        ? `<button type="button" class="stemm${m.v === max ? ' pk' : ''}" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${commits(x, m.v)}`)}">${inner}</button>`
        : `<span class="stemm nil">${inner}</span>`;
    })
    .join('');
}

/* ───── lines: the shoot is what was added, the roots what was removed ───── */
export function shootAndRoot(x: Ctx): string {
  const a = x.s['volume.additions'];
  const d = x.s['volume.deletions'];
  const max = Math.max(1, a, d);
  const up = a ? 0.35 + 0.65 * Math.sqrt(a / max) : 0;
  const dn = d ? 0.35 + 0.65 * Math.sqrt(d / max) : 0;
  const r = rand(x.b.person.id + 'lines');
  const G = 390;
  let body = `<path class="soil" d="M-900 ${G}C-300 ${G - 14} 100 ${G + 10} 260 ${G}S700 ${G - 12} 1400 ${G + 4}V1400H-900Z"/>`;
  let grains = '';
  for (let i = 0; i < 90; i++) grains += `M${f(-200 + r() * 900)} ${f(G + 22 + r() * 300)}h.1`;
  body += `<path class="grain" d="${grains}"/>`;
  if (up) {
    const top = G - 350 * up;
    const c: Curve = [
      [250, G],
      [220, G - 120 * up],
      [290, G - 250 * up],
      [250, top],
    ];
    body += sprig(
      c,
      {
        leaves: Math.round(5 + 9 * up),
        len: 70 + 56 * up,
        w: 25 + 14 * up,
        kind: 'ovate',
        w0: 14,
        from: 0.16,
        spread: 56,
      },
      r,
    );
    body += place(250, top, -92, grow(bloom(20 + 18 * up, 9, r), 16));
  }
  if (dn) {
    body += `<g class="rootsys">${roots(250, G - 2, 90, 88 * dn, 4, r, 13 * dn)}${roots(248, G + 4, 146, 72 * dn, 3, r, 8 * dn)}${roots(252, G + 4, 34, 72 * dn, 3, r, 8 * dn)}</g>`;
  }
  body += `<g transform="translate(250 ${G})">${seed(17, 22, 'sd big')}</g>`;
  return plate(500, 700, body, '', 'bo-lines');
}
