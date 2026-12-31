/** Drawings for this act. The handover. */
import type { Ctx } from '../../../shared/ctx';
import { esc, hashStr, rng } from '../../../shared/util';
import { dd, dayLabel, monthName, periodMonths } from '../../../screens/parts';
import { fx } from './draw';
import { commits } from './common';

/** Every commit as a survey mark: the day of the period across, the hour of the day up. */
export function survey(x: Ctx): string {
  const s = x.s;
  const r = rng(hashStr(x.b.person.id));
  const hours = s['rhythm.hours'];
  const tot = hours.reduce((t, v) => t + v, 0) || 1;
  const start = Date.parse(x.b.period.start);
  const span = Math.max(1, Date.parse(x.b.period.end) - start);
  const W = 300;
  const H = 240;
  const at = (day: string) => Math.min(1, Math.max(0, (Date.parse(day) - start) / span));
  let marks = '';
  let count = 0;
  for (const [day, n] of Object.entries(s['calendar.days']).sort(([a], [b]) => a.localeCompare(b))) {
    if (n <= 0) continue;
    const px = 3 + at(day) * (W - 6);
    let d = '';
    for (let i = 0; i < Math.min(n, 60); i++) {
      let u = r() * tot;
      let h = 0;
      while (h < 23 && u > (hours[h] as number)) {
        u -= hours[h] as number;
        h++;
      }
      d += `M${fx(px)} ${fx(H - ((h + r()) / 24) * H)}h0`;
      count++;
    }
    marks += `<g class="day" style="--i:${Math.floor((count / Math.max(1, s['volume.commits'])) * 12)}" role="button" aria-label="${esc(`${dayLabel(x.locale, day)} · ${commits(x, n)}`)}"${dd(x, 'day:' + day)}><path class="hit" d="${d}"/><path class="mk" d="${d}"/></g>`;
  }
  const months = periodMonths(x.b);
  let grid = '';
  for (let h = 6; h < 24; h += 6) grid += `<path class="gr" d="M0 ${H - (h / 24) * H}H${W}"/>`;
  for (const ym of months) grid += `<path class="gr" d="M${fx(at(ym + '-01') * W)} 0V${H}"/>`;
  const step = Math.ceil(months.length / 6);
  return (
    `<div class="bp-chart"><div class="hours" aria-hidden="true">${['24', '18', '12', '06', '00'].map((h) => `<span>${h}</span>`).join('')}</div>` +
    `<svg class="bp-survey" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="group" aria-label="${esc(x.t('bp.print.alt'))}">${grid}${marks}</svg>` +
    `<div class="when" aria-hidden="true">${months
      .filter((_, i) => i % step === 0)
      .map((ym) => `<span>${esc(monthName(x.locale, ym).replace('.', ''))}</span>`)
      .join('')}</div></div>`
  );
}
