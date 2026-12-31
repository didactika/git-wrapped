import { monthLong, monthName, periodMonths, type Ctx } from '../../shared/ctx';
import { list, metrics, ranking, series, type DetailView, type Point } from '../model';
import { round1, pctOf } from './common';

const hoursText = (x: Ctx, h: number): string =>
  h >= 48 ? `${x.d(round1(h / 24))} ${x.t('d.pipes.days')}` : `${x.d(h)} h`;

/** Continuous delivery month by month: successes and failures, repositories that fail most and the time to get back to green. */
export function pipesView(x: Ctx): DetailView | null {
  const { s } = x;
  const monthly = s['delivery.monthly'];
  const p = s['delivery.pipelines'];
  if (!p || !monthly?.length) return null;
  const by = new Map(monthly.map((m) => [m.month, m]));
  const months = periodMonths(x.b).filter((k) => by.has(k));
  const pts: Point[] = (months.length ? months : monthly.map((m) => m.month)).map((k) => {
    const m = by.get(k) as { ok: number; failed: number };
    const tot = m.ok + m.failed;
    return {
      label: monthName(x.locale, k).slice(0, 3),
      value: tot,
      fail: m.failed,
      text: `${monthLong(x.locale, k)} · ${x.t('d.pipes.month', { n: tot, v: x.d(pctOf(m.ok, tot)) })}`,
    };
  });
  const failed = monthly.reduce((t, m) => t + m.failed, 0);
  const rec = s['delivery.recovery'];
  const repos = s['delivery.repos'] ?? [];
  const rmax = Math.max(1, ...repos.map((r) => r.failed));
  const dur = s['delivery.avgDurationSec'];
  const blocks: DetailView['blocks'] = [
    metrics(
      { label: x.t('d.pipes.failed'), value: failed },
      ...(rec
        ? [
            {
              label: x.t('d.pipes.median'),
              value: rec.medianHours,
              decimals: 1,
              suffix: ' h',
              note: x.t('d.pipes.toGreen'),
            },
          ]
        : []),
      ...(dur
        ? [
            {
              label: x.t('d.pipes.duration'),
              value: round1(dur / 60),
              decimals: 1,
              suffix: ' min',
              note: x.t('d.pipes.perRun'),
            },
          ]
        : []),
    ),
    series(pts, x.t('d.pipes.byMonth'), 'bars', { rest: x.t('d.pipes.green'), part: x.t('d.pipes.notGreen') }),
    ...(repos.length
      ? [
          ranking(
            repos.map((r, k) => ({
              label: r.name,
              value: x.t('d.pipes.fails', { n: r.failed }),
              sub: x.t('d.pipes.ofRuns', { n: r.runs, v: x.d(pctOf(r.failed, r.runs)) }),
              share: r.failed / rmax,
              lead: String(k + 1),
            })),
            x.t('d.pipes.byRepo'),
          ),
        ]
      : []),
    ...(rec
      ? [
          list(
            [
              { label: x.t('d.pipes.fastest'), value: hoursText(x, rec.fastestHours) },
              { label: x.t('d.pipes.median'), value: hoursText(x, rec.medianHours) },
              { label: x.t('d.pipes.average'), value: hoursText(x, rec.avgHours) },
              { label: x.t('d.pipes.slowest'), value: hoursText(x, rec.slowestHours) },
            ],
            x.t('d.pipes.recovery', { n: rec.count }),
          ),
        ]
      : []),
  ];
  return { key: 'pipes', kicker: x.t('s.pipes.k'), title: x.t('d.pipes.title'), icon: 'check', blocks };
}
