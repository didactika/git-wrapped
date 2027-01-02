/** Drawings for this act. Service: season pass, timetable, cab and long line. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { addDays, dayLabel, streakDots } from '../../../screens/parts';
import { pct } from './common';

/** One long line across the stage, with a stop for each day of the longest streak. */
export function crossing(x: Ctx): string {
  const n = x.s['streak.longest'];
  const { first } = streakDots(n);
  const count = n - first + 1;
  // Upright for a phone, lying down for a wide stage: the same line with its bends at 45 degrees.
  const tall: [number, number][] = [
    [10, 120],
    [40, 120],
    [82, 78],
    [82, 62],
    [50, 30],
    [50, 12],
    [92, 12],
  ];
  const flat: [number, number][] = [
    [8, 80],
    [44, 80],
    [86, 38],
    [108, 38],
    [134, 12],
    [152, 12],
  ];
  const along = (pts: [number, number][], f: number): [number, number, number, number] => {
    const lengths = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]));
    let want = f * lengths.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < lengths.length - 1 && want > lengths[i]!) want -= lengths[i++]!;
    const u = want / lengths[i]!;
    const dx = pts[i + 1]![0] - pts[i]![0];
    const dy = pts[i + 1]![1] - pts[i]![1];
    const at = [pts[i]![0] + u * dx, pts[i]![1] + u * dy] as const;
    const dir = (j: number) =>
      [(pts[j + 1]![0] - pts[j]![0]) / lengths[j]!, (pts[j + 1]![1] - pts[j]![1]) / lengths[j]!] as const;
    // Next to a sharp right-hand bend the right hand is on top of the other segment: the number goes outside.
    for (const j of [lengths[i]! - want <= 7 ? i : -1, want <= 7 ? i - 1 : -1]) {
      if (j < 0 || j + 1 >= lengths.length) continue;
      const [ax, ay] = dir(j);
      const [bx, by] = dir(j + 1);
      if (ax * by - ay * bx <= 0 || ax * bx + ay * by >= 0.5) continue;
      const out = Math.hypot(ax + bx, ay + by);
      return [...at, (ay + by) / out, -(ax + bx) / out];
    }
    // The last two say where a number goes: beside the line, on the right hand of who travels it.
    return [...at, -dy / lengths[i]!, dx / lengths[i]!];
  };
  const path = (cls: string, w: number, h: number, pts: [number, number][]) =>
    `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="ln c1 tr-fade" d="M${pts.map((p) => p.join(' ')).join('L')}"/></svg>`;
  const st = x.s['streak.start'];
  let dots = '';
  for (let k = 0; k < count; k++) {
    const i = first + k;
    const f = count > 1 ? k / (count - 1) : 1;
    const [px, py, nx, ny] = along(tall, f);
    const [qx, qy, mx, my] = along(flat, f);
    const day = st ? addDays(st, i - 1) : '';
    const c = x.s['calendar.days'][day] ?? 0;
    const end = k === 0 || k === count - 1;
    const cls = `tr-stop tr-pop${k === count - 1 ? ' last' : k === 0 ? ' first' : ''}`;
    const style = `style="--i:${k};--x:${pct(px)};--y:${pct((py / 132) * 100)};--xw:${pct((qx / 160) * 100)};--yw:${pct((qy / 92) * 100)};--nx:${nx.toFixed(2)};--ny:${ny.toFixed(2)};--mx:${mx.toFixed(2)};--my:${my.toFixed(2)}"`;
    // The ends and every seventh day are numbered; every day is a stop.
    const mark = end || (i % 7 === 0 && k > 2 && k < count - 3) ? `<span>${x.n(i)}</span>` : '';
    dots +=
      day && c > 0
        ? `<button type="button" class="${cls}" ${style} data-d="day:${day}" aria-label="${esc(`${x.n(i)} · ${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: c })}`)}">${mark}</button>`
        : `<i class="${cls}" ${style}>${mark}</i>`;
  }
  return `<div class="tr-fit"><div class="tr-box tr-map tr-cross" style="--r:${(100 / 132).toFixed(4)};--rw:${(160 / 92).toFixed(4)}" data-rove>${path('tall', 100, 132, tall)}${path('flat', 160, 92, flat)}${dots}</div></div>`;
}
