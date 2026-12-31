import { dayOf } from '@git-wrapped/core';
import {
  addDays,
  dayLabel,
  dayLong,
  monthLong,
  periodMonths,
  weekdayOf,
  weekdayShort,
  type Ctx,
} from '../../shared/ctx';
import { chips, keyOf, list, metrics, ranking, ring, series, type DetailView, type Metric, type Point } from '../model';
import { round1, pctOf, daysOf, commitsWord, sameMonthDays, rankOf, hh } from './common';

export function dayView(x: Ctx, iso: string): DetailView | null {
  const { s } = x;
  const days = s['calendar.days'];
  const c = days[iso] ?? 0;
  if (c <= 0) return null;
  const all = daysOf(s);
  const total = s['volume.commits'];
  const max = Math.max(...all.map(([, v]) => v));
  const avg = total / Math.max(1, s['volume.activeDays']);
  const rank = rankOf(
    c,
    all.map(([, v]) => v),
  );
  const wd = weekdayOf(iso);
  const monday = addDays(iso, -wd);
  const week: Point[] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const v = days[d] ?? 0;
    return {
      label: weekdayShort(x.locale, d).slice(0, 2),
      value: v,
      text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`,
      current: d === iso,
    };
  });
  const tags = [
    ...(s['calendar.busiest']?.date === iso ? [{ label: x.t('d.day.busiest'), on: true }] : []),
    ...(s['streak.start'] && s['streak.end'] && iso >= s['streak.start'] && iso <= s['streak.end']
      ? [{ label: x.t('d.day.streak', { n: s['streak.longest'] }) }]
      : []),
    ...(wd >= 5 ? [{ label: x.t('d.day.weekend') }] : []),
    ...(c > avg * 1.5 ? [{ label: x.t('d.day.above') }] : []),
  ];
  const busiest = s['calendar.busiest']?.date === iso;
  const second = Math.max(0, ...all.filter(([d]) => d !== iso).map(([, v]) => v));
  const share: Metric = { label: x.t('d.day.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' };
  const ym = iso.slice(0, 7);
  const monthTotal = sameMonthDays(s, ym).reduce((t, [, v]) => t + v, 0);
  return {
    key: keyOf('day', iso),
    kicker: x.t('d.kicker.day'),
    title: dayLong(x.locale, iso),
    icon: 'cal',
    blocks: [
      ...(busiest
        ? [
            metrics(
              { label: x.t('d.day.vsAvg'), value: round1(c / avg), decimals: 1, prefix: '×' },
              share,
              ...(c > second && second > 0 ? [{ label: x.t('d.day.lead'), value: c - second, prefix: '+' }] : []),
            ),
          ]
        : [
            metrics({ label: x.t('u.commitsWord'), value: c }, share, {
              label: x.t('d.day.rank'),
              value: rank,
              prefix: '#',
              note: x.t('d.day.ofDays', { n: all.length }),
            }),
            ring(c / max, `${Math.round((c / max) * 100)} %`, x.t('d.day.vsBest')),
          ]),
      ...(tags.length ? [chips(tags)] : []),
      series(week, x.t('d.day.week')),
      list(
        [{ label: monthLong(x.locale, ym), value: commitsWord(x, monthTotal), to: keyOf('month', ym) }],
        x.t('d.day.inMonth'),
      ),
    ],
  };
}

export function monthView(x: Ctx, ym: string): DetailView | null {
  const { s } = x;
  const months = periodMonths(x.b);
  const by = new Map(s['volume.monthly'].map((m) => [m.month, m.commits]));
  const c = by.get(ym) ?? 0;
  if (c <= 0 || !months.includes(ym)) return null;
  const total = s['volume.commits'];
  const inMonth = sameMonthDays(s, ym);
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const daily: Point[] = Array.from({ length: nDays }, (_, i) => {
    const d = `${ym}-${String(i + 1).padStart(2, '0')}`;
    const v = s['calendar.days'][d] ?? 0;
    return {
      label: String(i + 1),
      value: v,
      text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`,
      to: v > 0 ? keyOf('day', d) : undefined,
    };
  });
  const top = [...inMonth].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  const prev = months[months.indexOf(ym) - 1];
  const pv = prev ? (by.get(prev) ?? 0) : 0;
  // A partial month (the current one, or the first of a period that does not start on day 1) is not set against a whole one.
  const whole =
    dayOf(x.b.generatedAt, x.b.tz) >= `${ym}-${String(nDays).padStart(2, '0')}` &&
    !(prev === months[0] && !x.b.period.start.endsWith('-01'));
  const delta = whole && pv > 0 ? Math.round(((c - pv) / pv) * 100) : null;
  const mx = Math.max(...months.map((k) => by.get(k) ?? 0));
  const items: Metric[] = [
    { label: x.t('u.commitsWord'), value: c },
    { label: x.t('d.month.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' },
    { label: x.t('d.month.active'), value: inMonth.length, note: x.t('d.month.ofDays', { n: nDays }) },
  ];
  if (delta !== null)
    items.push({ label: x.t('d.month.vsPrev'), value: delta, prefix: delta > 0 ? '+' : '', suffix: ' %' });
  return {
    key: keyOf('month', ym),
    kicker: x.t('d.kicker.month'),
    title: monthLong(x.locale, ym),
    icon: 'cal',
    blocks: [
      metrics(...items),
      ...(c === mx ? [chips([{ label: x.t('d.month.best'), on: true }])] : []),
      series(daily, x.t('d.month.daily')),
      ranking(
        top.map(([d, v], i) => ({
          label: dayLabel(x.locale, d),
          value: commitsWord(x, v),
          share: v / (top[0]?.[1] ?? 1),
          to: keyOf('day', d),
          lead: String(i + 1),
        })),
        x.t('d.month.top'),
      ),
    ],
  };
}

export function hourView(x: Ctx, arg: string): DetailView | null {
  const { s } = x;
  const h = Number(arg);
  const hours = s['rhythm.hours'];
  if (!Number.isInteger(h) || h < 0 || h > 23 || !((hours[h] ?? 0) > 0)) return null;
  const c = hours[h] as number;
  const total = hours.reduce((t, v) => t + v, 0);
  const max = Math.max(...hours);
  const part = h >= 21 || h < 5 ? 'night' : h < 8 ? 'dawn' : h < 13 ? 'morning' : h < 21 ? 'afternoon' : 'night';
  const points: Point[] = hours.map((v, i) => ({
    label: String(i).padStart(2, '0'),
    value: v,
    text: `${hh(i)} · ${commitsWord(x, v)}`,
    current: i === h,
  }));
  return {
    key: keyOf('hour', arg),
    kicker: x.t('d.kicker.hour'),
    title: `${hh(h)} – ${hh((h + 1) % 24)}`,
    subtitle: x.t('d.hour.' + part),
    icon: 'sun',
    blocks: [
      metrics(
        { label: x.t('u.commitsWord'), value: c },
        { label: x.t('d.hour.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' },
        {
          label: x.t('d.day.rank'),
          value: rankOf(c, hours),
          prefix: '#',
          note: x.t('d.hour.ofHours', { n: hours.filter((v) => v > 0).length }),
        },
      ),
      ring(c / max, `${Math.round((c / max) * 100)} %`, x.t('d.hour.vsPeak')),
      ...(s['rhythm.peakHour'] === h ? [chips([{ label: x.t('s.clock.peak'), on: true }])] : []),
      series(points, x.t('d.hour.all')),
    ],
  };
}
