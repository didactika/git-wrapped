/** Drawings for this act. The chart of the year. */
import { esc, hashStr, rng } from '../../../shared/util';
import { dayLabel, label, monthName, periodMonths } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { circle, f, star, svg, text } from './kit';
import { total, spot } from './common';

/** The oval chart of the whole sky: longitude the day of the period, latitude the hour, a star every day with commits. */
export function allSky(x: Ctx, tall: boolean): string {
  const rx = tall ? 58 : 102;
  const ry = tall ? 92 : 56;
  const cx = rx + (tall ? 19 : 4);
  const cy = ry + 9;
  const W = cx + rx + (tall ? 3 : 4);
  const H = cy * 2;
  const months = periodMonths(x.b);
  const startMs = Date.parse(`${months[0]}-01T00:00:00Z`);
  const [ly, lm] = months[months.length - 1]!.split('-').map(Number) as [number, number];
  const span = Math.max(1, Date.UTC(ly, lm, 1) - startMs);
  const half = (v: number) => Math.sqrt(Math.max(0, 1 - v * v));
  // `t`: place in the period (0 to 1); `v`: across the other axis (-1 to 1). Upright, the year runs from top to bottom.
  const at = (t: number, v: number): [number, number] =>
    tall ? [cx + v * half(2 * t - 1) * rx, cy + (2 * t - 1) * ry] : [cx + (2 * t - 1) * half(v) * rx, cy + v * ry];
  const curve = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${f(a)} ${f(b)}`).join('');
  let grid = '';
  let labels = '';
  months.forEach((m, i) => {
    const t = (Date.parse(`${m}-01T00:00:00Z`) - startMs) / span;
    if (i) grid += curve(Array.from({ length: 25 }, (_, k) => at(t, k / 12 - 1)));
  });
  months.forEach((m, i) => {
    const t = (Date.parse(`${m}-01T00:00:00Z`) - startMs) / span;
    const next = months[i + 1];
    const mid = (t + (next ? (Date.parse(`${next}-01T00:00:00Z`) - startMs) / span : 1)) / 2;
    const name = monthName(x.locale, m).replace('.', '');
    if (tall) labels += text(4, cy + (2 * mid - 1) * ry + 1.6, name, 'cos-mo', ' style="text-anchor:start"');
    else if (i % 2 === 0) {
      const [px] = at(mid, 0);
      labels += text(px, cy + ry + 8, name, 'cos-mo');
    }
  });
  let hours = '';
  for (const hour of [6, 12, 18]) {
    const v = hour / 12 - 1;
    grid += curve(Array.from({ length: 41 }, (_, k) => at(k / 40, v)));
    const [hx, hy] = tall ? [cx + v * rx, cy - ry - 2.4] : [cx + rx * half(v) + 1.5, cy + v * ry + 1.6];
    hours += text(hx, hy, `${hour} h`, 'cos-num', tall ? '' : ' style="text-anchor:start"');
  }
  const h = x.s['rhythm.hours'];
  const sum = total(h) || 1;
  const r = rng(hashStr(x.b.person.id));
  const days = Object.entries(x.s['calendar.days'])
    .filter(([, v]) => v > 0)
    .sort((a, b) => a[0].localeCompare(b[0]));
  const max = Math.max(1, ...days.map(([, v]) => v));
  let stars = '';
  for (const [iso, v] of days) {
    let u = r() * sum;
    let hour = 0;
    while (hour < 23 && u >= (h[hour] ?? 0)) {
      u -= h[hour] ?? 0;
      hour++;
    }
    const t = Math.min(1, Math.max(0, (Date.parse(`${iso}T00:00:00Z`) - startMs + 43200000) / span));
    const [px, py] = at(t, ((hour + r()) / 24) * 1.86 - 0.93);
    const size = Math.sqrt(v / max);
    const mark =
      size > 0.72 ? star(px, py, 1.6 + size * 3, 'cos-dot hi', 4, 0.3) : circle(px, py, 0.5 + size * 1.7, 'cos-dot');
    stars += spot(
      x,
      `day:${iso}`,
      `${dayLabel(x.locale, iso)} · ${x.t('u.commits', { n: v })}`,
      circle(px, py, 2.6, 'cos-hit') + mark,
    );
  }
  return svg(
    `0 0 ${W} ${H + (tall ? 0 : 6)}`,
    `<ellipse class="cos-ln bold" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/><ellipse class="cos-ln" cx="${cx}" cy="${cy}" rx="${rx + 2}" ry="${ry + 2}"/><path class="cos-ln faint" d="${grid}"/>${labels}${hours}<g class="cos-rise" data-rove style="--i:4">${stars}</g>`,
    tall ? 'cos-tall' : 'cos-flat',
    ` role="group" aria-label="${esc(x.t('cos.print.alt'))}"`,
  );
}

/** The name of an archetype with its modifier, if any. */
export function archetypeName(x: Ctx): { name: string; mod: string } {
  const a = x.b.profile.archetype;
  const m = x.b.profile.modifier;
  return { name: a ? label(x, 'archetype.' + a.id, a.id) : '', mod: a && m ? label(x, 'modifier.' + m, m) : '' };
}
