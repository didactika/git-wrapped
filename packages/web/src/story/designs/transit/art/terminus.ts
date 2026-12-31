/** Drawings for this act. Terminus: tickets, the year as a line, stations, sign and card. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { addDays, dayLabel, monthName, periodMonths } from '../../../screens/parts';
import { fit, t } from './common';

/** The year as one octagonal spiral from January (centre) to December: each day with commits is a station. */
export function spiral(x: Ctx): string {
  const start = x.b.period.start;
  const total = Math.max(1, Math.round((Date.parse(x.b.period.end) - Date.parse(start)) / 86400000) + 1);
  const turns = 4;
  const corners: [number, number][] = [];
  for (let k = 0; k <= turns * 8; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 4;
    const r = 9 + (38 * k) / (turns * 8);
    corners.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]);
  }
  const acc = [0];
  for (let i = 1; i < corners.length; i++)
    acc.push(acc[i - 1]! + Math.hypot(corners[i]![0] - corners[i - 1]![0], corners[i]![1] - corners[i - 1]![1]));
  const all = acc.at(-1)!;
  const point = (f: number): { p: [number, number]; seg: number } => {
    const want = f * all;
    let i = 1;
    while (i < acc.length - 1 && acc[i]! < want) i++;
    const u = (want - acc[i - 1]!) / Math.max(0.001, acc[i]! - acc[i - 1]!);
    return {
      p: [
        corners[i - 1]![0] + u * (corners[i]![0] - corners[i - 1]![0]),
        corners[i - 1]![1] + u * (corners[i]![1] - corners[i - 1]![1]),
      ],
      seg: i,
    };
  };
  const xy = (p: [number, number]) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
  const max = Math.max(1, ...Object.values(x.s['calendar.days']));
  let lines = '';
  let stops = '';
  let marks = '';
  periodMonths(x.b).forEach((ym, m) => {
    const from = Math.max(0, Math.round((Date.parse(`${ym}-01`) - Date.parse(start)) / 86400000));
    const [y, mo] = ym.split('-').map(Number) as [number, number];
    const to = Math.min(total, from + new Date(Date.UTC(y, mo, 0)).getUTCDate());
    const a = point(from / total);
    const b = point(to / total);
    let d = `M${xy(a.p)}`;
    for (let i = a.seg; i < b.seg; i++) d += `L${xy(corners[i]!)}`;
    d += `L${xy(b.p)}`;
    lines += `<path class="ln c${(m % 6) + 1} tr-fade" style="--i:${m}" d="${d}"/>`;
    marks += `<circle class="mk" cx="${a.p[0].toFixed(2)}" cy="${a.p[1].toFixed(2)}" r="1.5"/>`;
    for (let day = from; day < to; day++) {
      const key = addDays(start, day);
      const c = x.s['calendar.days'][key] ?? 0;
      if (c <= 0) continue;
      const p = point((day + 0.5) / total).p;
      stops += `<circle class="st" cx="${p[0].toFixed(2)}" cy="${p[1].toFixed(2)}" r="${(0.4 + 0.85 * Math.sqrt(c / max)).toFixed(2)}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"/>`;
    }
  });
  const first = point(0).p;
  const last = point(1).p;
  const months = periodMonths(x.b);
  const ends =
    `<circle class="term" cx="${first[0].toFixed(2)}" cy="${first[1].toFixed(2)}" r="2.6"/>` +
    `<circle class="term" cx="${last[0].toFixed(2)}" cy="${last[1].toFixed(2)}" r="2.6"/>` +
    `<text x="50" y="49">${esc(monthName(x.locale, months[0]!).toUpperCase())}</text>` +
    `<text x="50" y="55">${esc(monthName(x.locale, months.at(-1)!).toUpperCase())}</text>` +
    `<path class="to" d="M50 50.4v1.4"/>`;
  return fit(
    1,
    'tr-spiral',
    `<svg viewBox="0 0 100 100" role="group" aria-label="${t(x, 's.print.alt')}">${lines}${marks}<g data-rove>${stops}</g>${ends}</svg>`,
  );
}
