import { dayLabel, monthLong, monthName, periodMonths, type Ctx } from '../../shared/ctx';
import { keyOf, metrics, ranking, series, text, type DetailView, type Point } from '../model';
import { commitsWord } from './common';

export function growthView(x: Ctx, id: string): DetailView | null {
  const g = x.s.growth;
  if (!g) return null;
  const spec: Record<string, { name: string; a: number | null; b: number | null }> = {
    commits: { name: x.t('s.growth.commits'), a: g.first.commits, b: g.second.commits },
    review: { name: x.t('s.growth.review'), a: g.first.avgFirstReviewHours, b: g.second.avgFirstReviewHours },
    langs: { name: x.t('s.growth.langs'), a: g.first.langCount, b: g.second.langCount },
  };
  const sp = spec[id];
  if (!sp || sp.a === null || sp.b === null) return null;
  const s = x.s;
  const blocks: DetailView['blocks'] = [];
  if (id === 'commits') {
    const months = periodMonths(x.b).filter((m) => !g.until || m <= g.until.slice(0, 7));
    const by = new Map(s['volume.monthly'].map((m) => [m.month, m.commits]));
    const half = Math.ceil(months.length / 2);
    const pts: Point[] = months.map((k, i) => ({
      label: monthName(x.locale, k).slice(0, 3),
      value: by.get(k) ?? 0,
      text: `${monthLong(x.locale, k)} · ${commitsWord(x, by.get(k) ?? 0)}`,
      to: (by.get(k) ?? 0) > 0 ? keyOf('month', k) : undefined,
      current: i >= half,
    }));
    const best = (from: number, to: number) => {
      let bi = from;
      for (let i = from; i < to; i++)
        if ((by.get(months[i] as string) ?? 0) > (by.get(months[bi] as string) ?? 0)) bi = i;
      return bi;
    };
    const b1 = best(0, half);
    const b2 = best(half, months.length);
    blocks.push(
      metrics(
        {
          label: x.t('d.growth.best1'),
          value: by.get(months[b1] as string) ?? 0,
          note: monthLong(x.locale, months[b1] as string),
        },
        ...(b2 < months.length
          ? [
              {
                label: x.t('d.growth.best2'),
                value: by.get(months[b2] as string) ?? 0,
                note: monthLong(x.locale, months[b2] as string),
              },
            ]
          : []),
      ),
      series(pts, x.t('d.growth.monthly')),
      text(x.t('d.growth.halves')),
    );
  } else if (id === 'review') {
    const avg = s['collab.avgFirstReviewHours'];
    blocks.push(
      metrics(
        ...(avg !== null ? [{ label: x.t('d.growth.periodAvg'), value: avg, decimals: 1, suffix: ' h' }] : []),
        ...(s['collab.prsMerged'] !== null
          ? [{ label: x.t('d.reviews.merged'), value: s['collab.prsMerged'] as number }]
          : []),
      ),
      text(x.t('d.growth.lowerBetter')),
    );
  } else {
    const langs = s['code.languages'].filter((l) => l.pct >= 3);
    const max = Math.max(1, ...langs.map((l) => l.lines));
    blocks.push(
      metrics({ label: x.t('d.growth.inPeriod'), value: s['code.langCount'] }),
      ranking(
        langs.map((l, k) => ({
          label: l.name,
          value: `${x.d(l.pct)} %`,
          share: l.lines / max,
          to: keyOf('lang', l.name),
          lead: String(k + 1),
        })),
        x.t('d.lang.all'),
      ),
      text(x.t('d.growth.langsHow')),
    );
  }
  if (g.until) blocks.push(text(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })));
  return { key: keyOf('growth', id), kicker: x.t('s.growth.k'), title: sp.name, icon: 'star', blocks };
}
