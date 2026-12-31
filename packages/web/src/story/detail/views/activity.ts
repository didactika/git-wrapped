import { addDays, dayLabel, weekdayShort, type Ctx } from '../../shared/ctx';
import { keyOf, metrics, ranking, ring, series, type DetailView, type Point } from '../model';
import { round1, pctOf, commitsWord, hh } from './common';

/** The commits from every angle: week, hours, repositories and kinds of change. */
export function commitsView(x: Ctx): DetailView | null {
  const { s } = x;
  const n = s['volume.commits'];
  if (n <= 0) return null;
  const wd = s['rhythm.weekdays'];
  const wdMax = Math.max(1, ...wd);
  const wdBest = wd.indexOf(Math.max(...wd));
  const monday = '2024-01-01';
  const week: Point[] = wd.map((v, i) => {
    const d = addDays(monday, i);
    const name = new Intl.DateTimeFormat(x.locale, { weekday: 'long', timeZone: 'UTC' }).format(
      new Date(`${d}T00:00:00Z`),
    );
    return {
      label: weekdayShort(x.locale, d).slice(0, 2),
      value: v,
      text: `${name} · ${commitsWord(x, v)}`,
      current: i === wdBest,
    };
  });
  const hours = s['rhythm.hours'];
  const hmax = Math.max(1, ...hours);
  const hp: Point[] = hours.map((v, i) => ({
    label: String(i).padStart(2, '0'),
    value: v,
    text: `${hh(i)} · ${commitsWord(x, v)}`,
    to: v > 0 ? keyOf('hour', String(i)) : undefined,
    current: v === hmax,
  }));
  const repos = s['code.repos'].slice(0, 5);
  const rmax = Math.max(1, ...repos.map((r) => r.commits));
  const types = s['text.types'];
  const kinds: [string, number][] = (['feat', 'fix', 'docs', 'refactor', 'other'] as const)
    .map((k) => [k, types[k]] as [string, number])
    .filter(([, v]) => v > 0);
  const tmax = Math.max(1, ...kinds.map(([, v]) => v));
  return {
    key: 'commits',
    kicker: x.t('slide.commits'),
    title: x.t('d.commits.title'),
    icon: 'triple',
    blocks: [
      metrics(
        { label: x.t('d.commits.perActive'), value: round1(n / Math.max(1, s['volume.activeDays'])), decimals: 1 },
        { label: x.t('d.commits.weekend'), value: s['rhythm.weekendPct'], decimals: 1, suffix: ' %' },
        { label: x.t('d.commits.msgLen'), value: s['text.avgLen'], note: x.t('d.commits.chars') },
      ),
      series(week, x.t('d.commits.week')),
      series(hp, x.t('d.hour.all')),
      ranking(
        repos.map((r, k) => ({
          label: r.name,
          value: `${x.d(pctOf(r.commits, n))} %`,
          share: r.commits / rmax,
          to: keyOf('repo', r.name),
          lead: String(k + 1),
        })),
        x.t('d.repo.all'),
      ),
      ...(kinds.length
        ? [
            ranking(
              kinds.map(([k, v]) => ({ label: x.t('d.type.' + k), value: `${x.d(pctOf(v, n))} %`, share: v / tmax })),
              x.t('d.commits.types'),
            ),
          ]
        : []),
    ],
  };
}

export function streakView(x: Ctx): DetailView | null {
  const { s } = x;
  const a = s['streak.start'];
  const b = s['streak.end'];
  if (!a || !b || s['streak.longest'] < 2) return null;
  const pts: Point[] = [];
  for (let d = a; d <= b && pts.length < 62; d = addDays(d, 1)) {
    const v = s['calendar.days'][d] ?? 0;
    pts.push({
      label: String(Number(d.slice(8))),
      value: v,
      text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`,
      to: v > 0 ? keyOf('day', d) : undefined,
    });
  }
  const sum = pts.reduce((t, p) => t + p.value, 0);
  const best = pts.reduce((m, p, i) => (p.value > (pts[m] as Point).value ? i : m), 0);
  const bestDay = addDays(a, best);
  return {
    key: 'streak',
    kicker: x.t('s.streak.k'),
    title: x.t('d.streak.title'),
    icon: 'flame',
    blocks: [
      metrics(
        { label: x.t('u.commitsWord'), value: sum },
        {
          label: x.t('d.streak.avg'),
          value: round1(sum / Math.max(1, pts.length)),
          decimals: 1,
          note: x.t('d.streak.perDay'),
        },
        { label: x.t('d.streak.best'), value: (pts[best] as Point).value, note: dayLabel(x.locale, bestDay) },
      ),
      ring(
        Math.min(1, s['streak.longest'] / Math.max(1, s['volume.activeDays'])),
        `${x.d(pctOf(s['streak.longest'], s['volume.activeDays']))} %`,
        x.t('d.streak.ofActive'),
      ),
      series(pts, x.t('d.streak.days')),
    ],
  };
}

export function wordView(x: Ctx, word: string): DetailView | null {
  const w = x.s['text.words'];
  const i = w.findIndex((v) => v.word === word);
  if (i < 0) return null;
  const total = w.reduce((t, v) => t + v.count, 0);
  const max = Math.max(...w.map((v) => v.count), 1);
  const count = (w[i] as (typeof w)[number]).count;
  const other = w[i === 0 ? 1 : i - 1];
  const gap = other ? Math.abs(count - other.count) : 0;
  return {
    key: keyOf('word', word),
    kicker: x.t('d.kicker.word'),
    title: word,
    icon: 'book',
    blocks: [
      metrics(
        { label: x.t('d.word.share'), value: pctOf(count, total), decimals: 1, suffix: ' %' },
        { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.word.ofWords', { n: w.length }) },
        ...(other && gap > 0
          ? [{ label: x.t(i === 0 ? 'd.word.ahead' : 'd.word.behind', { word: other.word }), value: gap }]
          : []),
      ),
      ranking(
        w.slice(0, 8).map((v, k) => ({
          label: v.word,
          value: x.n(v.count),
          share: v.count / max,
          current: v.word === word,
          lead: String(k + 1),
        })),
        x.t('d.word.all'),
      ),
    ],
  };
}
