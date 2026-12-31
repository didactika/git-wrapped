/** Drawings for this act. The survey. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { monthName } from '../../../screens/parts';
import { fx, hatch, iso, prism, svg } from './draw';
import { monthly } from './common';

/** The year as a building pulled apart: one slab per month, as wide as the month was busy. */
export function tower(x: Ctx): string {
  const months = monthly(x);
  const max = Math.max(1, ...months.map((m) => m.v));
  const c = Math.cos(Math.PI / 6);
  const P = (px: number, py: number, pz: number) => `${fx(112 + (px - py) * c)} ${fx((px + py) * 0.5 - pz)}`;
  const h = 7;
  const gap = 9;
  const n = months.length;
  const top = n * (h + gap);
  let out = `<defs>${hatch('bp-open', 3.2, 60)}</defs>`;
  months.forEach((m, i) => {
    const k = m.v ? 0.34 + 0.66 * Math.sqrt(m.v / max) : 0.18;
    const a = 45 * k;
    const z = i * (h + gap);
    const t = z + h;
    const left = `M${P(-a, a, z)}L${P(a, a, z)}L${P(a, a, t)}L${P(-a, a, t)}Z`;
    const right = `M${P(a, a, z)}L${P(a, -a, z)}L${P(a, -a, t)}L${P(a, a, t)}Z`;
    const roof = `M${P(-a, -a, t)}L${P(a, -a, t)}L${P(a, a, t)}L${P(-a, a, t)}Z`;
    const lx = 112 + 2 * a * c;
    const ly = -t;
    out +=
      `<g class="slab${m.v === max ? ' pk' : ''}${m.v ? '' : ' nil'}" style="--i:${i}">` +
      `<path class="face" d="${left}"/><path class="face" d="${right}"/><path class="hatched" d="${right}" fill="url(#bp-open)"/>` +
      `<path class="roof" d="${roof}"/><path class="lead" d="M${fx(lx)} ${fx(ly)}H202"/>` +
      `<text x="205" y="${fx(ly + 2.6)}">${esc(monthName(x.locale, m.ym).replace('.', '').toUpperCase())}</text></g>`;
  });
  const y1 = -top - 14;
  out += `<path class="axis" d="M112 ${fx(y1)}V30"/>`;
  out += `<g class="dimv"><path d="M16 ${fx(-top + gap)}V0M11 ${fx(-top + gap)}H21M11 0H21M13 ${fx(-top + gap + 3)}l6-6M13 3l6-6"/><text transform="translate(9 ${fx((-top + gap) / 2)}) rotate(-90)">${esc(x.b.period.label)}</text></g>`;
  return `<svg class="bp-iso" viewBox="0 ${fx(y1)} 244 ${fx(30 - y1 + 24)}" aria-hidden="true">${out}</svg>`;
}

/** What was added stands on the ground; what was removed is the dashed volume dug under it. */
export function section(x: Ctx): string {
  const a = x.s['volume.additions'];
  const d = x.s['volume.deletions'];
  const max = Math.max(1, a, d);
  const hi = Math.max(14, (a / max) * 170);
  const lo = Math.max(14, (d / max) * 170);
  const S = 84;
  const gap = 108;
  const up = prism(0, 0, 0, S, S, hi);
  const dn = prism(gap, 0, -lo, S, S, lo);
  const ground = prism(-18, -18, -7, gap + S + 36, S + 36, 7);
  let floors = '';
  for (let z = 17; z < hi - 4; z += 17) floors += `M${iso(0, S, z)}L${iso(S, S, z)}L${iso(S, 0, z)}`;
  // Screen coordinates of the corners the dimension lines measure.
  const C = Math.cos(Math.PI / 6);
  const ax = -S * C - 16;
  const bx = (gap + S) * C + 16;
  const ay = S / 2;
  const by = (gap + S) / 2;
  const tick = (px: number, py: number) => `M${fx(px - 5)} ${fx(py + 5)}l10-10`;
  let body = `<defs>${hatch('bp-new', 7)}${hatch('bp-old', 7, -45)}</defs>`;
  body += `<g class="gy down"><path class="old" d="${dn.left}"/><path class="old" d="${dn.right}"/><path d="${dn.right}" fill="url(#bp-old)"/><path class="old" d="M${iso(gap, 0, -lo)}L${iso(gap + S, 0, -lo)}M${iso(gap, 0, -lo)}L${iso(gap, S, -lo)}M${iso(gap, 0, -lo)}L${iso(gap, 0, 0)}"/></g>`;
  body += `<path class="plate" d="${ground.top}"/><path class="edge" d="${ground.left}"/><path class="edge" d="${ground.right}"/><path class="pit" d="${prism(gap, 0, 0, S, S, 0).top}"/>`;
  body += `<g class="gy up"><path class="new" d="${up.left}"/><path class="new side" d="${up.right}"/><path d="${up.right}" fill="url(#bp-new)"/><path class="new roof" d="${up.top}"/><path class="floors" d="${floors}"/></g>`;
  body +=
    `<path class="thin" d="M${fx(ax)} ${fx(ay - hi)}V${fx(ay)}M${fx(ax - 7)} ${fx(ay - hi)}H${fx(-S * C)}M${fx(ax - 7)} ${fx(ay)}H${fx(-S * C)}` +
    `${tick(ax, ay - hi)}${tick(ax, ay)}M${fx(bx)} ${fx(by)}V${fx(by + lo)}M${fx((gap + S) * C)} ${fx(by)}H${fx(bx + 7)}M${fx((gap + S) * C)} ${fx(by + lo)}H${fx(bx + 7)}` +
    `${tick(bx, by)}${tick(bx, by + lo)}"/>`;
  const x0 = ax - 10;
  const x1 = bx + 10;
  const y0 = Math.min(-hi - 6, -(S + 36) / 2);
  const y1 = Math.max((gap + 2 * S) / 2 + lo + 8, (gap + 2 * S + 36) / 2 + 8);
  return `<svg class="bp-section" viewBox="${fx(x0)} ${fx(y0)} ${fx(x1 - x0)} ${fx(y1 - y0)}" aria-hidden="true">${body}</svg>`;
}

/** The beam of the biggest commit: an I section in a detail bubble, its two dimensions being what it added and removed. */
export function detail(x: Ctx, add: number, del: number): string {
  return svg(
    200,
    200,
    `<defs>${hatch('bp-big', 7)}</defs><circle class="ring" cx="100" cy="100" r="96"/><circle class="ring2" cx="100" cy="100" r="91"/>
<g class="ibeam"><path class="cut" d="M54 62H134V80H104V136H134V154H54V136H84V80H54Z"/><path d="M54 62H134V80H104V136H134V154H54V136H84V80H54Z" fill="url(#bp-big)"/></g>
<path class="thin" d="M54 44V58M134 44V58M54 50H134M50 54l8-8M130 54l8-8M140 62H156M140 154H156M150 62V154M146 66l8-8M146 158l8-8"/><path class="axis" d="M94 58V176M30 108H148"/>
<text class="v" x="94" y="30">+${esc(x.n(add))}</text><text class="u" x="94" y="43.5">${esc(x.t('s.lines.added'))}</text>
<g transform="translate(168 108) rotate(-90)"><text class="v" y="0">−${esc(x.n(del))}</text><text class="u" y="13">${esc(x.t('s.lines.deleted'))}</text></g>`,
    'bp-detail',
  );
}
