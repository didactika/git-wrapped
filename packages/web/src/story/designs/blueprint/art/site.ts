/** Drawings for this act. The site. */
import type { Stats } from '@git-wrapped/core';
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { dd } from '../../../screens/parts';
import { fx, hatch, iso, prism } from './draw';
import { commits } from './common';

const HATCHES = 6;

/** The legend of materials: each language a layer of the section, as thick as its share. */
export function materials(x: Ctx): string {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [
    ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
    ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
  ];
  return `<div class="bp-layers" data-rove>${parts
    .map((p, i) => {
      const open = dd(x, p.key);
      const tag = open ? 'button' : 'div';
      return (
        `<${tag}${open ? ` type="button"${open}` : ''} class="layer" style="--g:${fx(Math.max(p.pct, 6))};--i:${i}">` +
        `<i class="mat m${i % HATCHES}" aria-hidden="true"></i><span class="lead" aria-hidden="true"></span><span class="what"><b title="${esc(p.name)}">${esc(p.name)}</b><em>${x.d(p.pct)}&#160;%</em></span></${tag}>`
      );
    })
    .join('')}</div>`;
}

/** Where up to five buildings stand on the site: x, y, width and depth. */
const PLOTS: [number, number, number, number][] = [
  [0, 0, 80, 80],
  [104, 0, 62, 62],
  [0, 104, 62, 62],
  [104, 92, 52, 52],
  [190, 30, 40, 52],
];

export function sitePlan(x: Ctx, repos: Stats['code.repos']): string {
  const max = Math.max(1, ...repos.map((r) => r.commits));
  const C = Math.cos(Math.PI / 6);
  const tall = repos.map((r) => 14 + 120 * (r.commits / max));
  const site = prism(-16, -16, -8, 262, 198, 8);
  let body =
    `<defs>${hatch('bp-plan', 5, 60)}</defs><path class="plate" d="${site.top}"/>` +
    `<path class="edge" d="${site.left}"/><path class="edge" d="${site.right}"/><path class="street" d="M${iso(92, -16, 0)}L${iso(92, 182, 0)}M${iso(-16, 86, 0)}L${iso(246, 86, 0)}M${iso(178, -16, 0)}L${iso(178, 182, 0)}"/>`;
  // Far buildings first, so that the near ones stand in front.
  const order = repos.map((_, i) => i).sort((i, j) => PLOTS[i]![0] + PLOTS[i]![1] - (PLOTS[j]![0] + PLOTS[j]![1]));
  let top = -(198 + 16) / 2;
  for (const i of order) {
    const r = repos[i]!;
    const [px, py, w, d] = PLOTS[i]!;
    const h = tall[i]!;
    const p = prism(px, py, 0, w, d, h);
    let floors = '';
    for (let z = 12; z < h - 4; z += 12)
      floors += `M${iso(px, py + d, z)}L${iso(px + w, py + d, z)}L${iso(px + w, py, z)}`;
    const cx = (px + w / 2 - (py + d / 2)) * C;
    const cy = (px + w / 2 + py + d / 2) / 2 - h;
    top = Math.min(top, (px + py) / 2 - h);
    body +=
      `<g class="bld${i === 0 ? ' pk' : ''}" style="--i:${i}" role="button" aria-label="${esc(`${r.name} · ${commits(x, r.commits)}`)}"${dd(x, 'repo:' + r.name)}>` +
      `<path class="wall" d="${p.left}"/><path class="wall" d="${p.right}"/><path class="shade" d="${p.right}" fill="url(#bp-plan)"/>` +
      `<path class="wall roof" d="${p.top}"/><path class="floors" d="${floors}"/><circle cx="${fx(cx)}" cy="${fx(cy)}" r="14"/>` +
      `<text x="${fx(cx)}" y="${fx(cy + 6.6)}">${i + 1}</text></g>`;
  }
  const x0 = -198 * C - 4;
  const x1 = 262 * C + 4;
  const y0 = top - 8;
  const y1 = (246 + 182) / 2 + 12;
  return `<svg class="bp-plan" viewBox="${fx(x0)} ${fx(y0)} ${fx(x1 - x0)} ${fx(y1 - y0)}" role="group">${body}</svg>`;
}
