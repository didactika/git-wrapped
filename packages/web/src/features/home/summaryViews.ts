import { commitsView, streakView, viewFor } from '../../story/detail/views';
import { dayLabel, dayLong, label, monthLong, monthName, type Ctx } from '../../story/shared/ctx';
import { keyOf, list, ranking, series, type DetailView, type Point, type Row } from '../../story/detail/model';
import type { SummaryKind } from './summaryViews.types';

/*
 * The sheet behind each card of "Your year in figures". It is the story's detail sheet: what the story already tells
 * (week, hours, streak, one repository, one language, one badge) is reused, and each card adds what only it says.
 */

export const SUMMARY_TONE: Record<SummaryKind, NonNullable<DetailView['tone']>> = {
  commits: 'blue',
  days: 'lemon',
  streak: 'orange',
  repos: 'mint',
  langs: 'violet',
  badges: 'pink',
};

/** Days with commits, oldest first. */
export const activeDays = (x: Ctx): [string, number][] =>
  Object.entries(x.s['calendar.days'])
    .filter(([, v]) => v > 0)
    .sort(([a], [b]) => (a < b ? -1 : 1));

const dayRows = (x: Ctx, days: [string, number][]): Row[] =>
  days.map(([d, v]) => ({ label: dayLong(x.locale, d), value: x.t('u.commits', { n: v }), to: keyOf('day', d) }));
const busiest = (x: Ctx, n: number): [string, number][] => [...activeDays(x)].sort((a, b) => b[1] - a[1]).slice(0, n);
const view = (key: SummaryKind, kicker: string, title: string, blocks: DetailView['blocks']): DetailView => ({
  key,
  kicker,
  title,
  tone: SUMMARY_TONE[key],
  blocks,
});

/** The view a card opens, or null when there is nothing to tell. */
export function summaryView(x: Ctx, kind: SummaryKind): DetailView | null {
  const { s } = x;
  switch (kind) {
    case 'commits': {
      if (s['volume.commits'] <= 0) return null;
      const months = s['volume.monthly'];
      const max = Math.max(...months.map((m) => m.commits));
      const points: Point[] = months.map((m) => ({
        label: monthName(x.locale, m.month).slice(0, 3),
        value: m.commits,
        text: `${monthLong(x.locale, m.month)} · ${x.t('u.commits', { n: m.commits })}`,
        to: m.commits > 0 ? keyOf('month', m.month) : undefined,
        current: m.commits === max,
      }));
      const week = commitsView(x)?.blocks.filter((b) => b.kind === 'series') ?? [];
      return view('commits', x.t('slide.commits'), x.t('home.detail.months'), [
        series(points),
        list(dayRows(x, busiest(x, 1)), x.t('home.detail.best')),
        ...week,
      ]);
    }
    case 'days':
      return activeDays(x).length
        ? view('days', x.t('home.sum.days'), x.t('home.detail.days'), [
            list(dayRows(x, busiest(x, 3)), x.t('d.month.top')),
          ])
        : null;
    case 'streak': {
      const v = streakView(x);
      const a = s['streak.start'];
      const b = s['streak.end'];
      return v && a && b
        ? {
            ...v,
            key: 'streak',
            tone: SUMMARY_TONE.streak,
            subtitle: `${dayLabel(x.locale, a)} – ${dayLabel(x.locale, b)}`,
          }
        : null;
    }
    case 'repos': {
      const repos = s['code.repos'];
      if (!repos.length) return null;
      const total = Math.max(1, s['volume.commits']);
      const top = Math.max(1, ...repos.map((r) => r.commits));
      return view('repos', x.t('home.sum.repos'), x.t('d.repo.all'), [
        ranking(
          repos.map((r, i) => ({
            label: r.name,
            value: `${x.d((r.commits / total) * 100)} %`,
            sub: x.t('u.commits', { n: r.commits }),
            share: r.commits / top,
            to: keyOf('repo', r.name),
            lead: String(i + 1),
          })),
        ),
      ]);
    }
    case 'langs': {
      const langs = s['code.languages'];
      if (!langs.length) return null;
      const top = Math.max(1, ...langs.map((l) => l.pct));
      return view('langs', x.t('slide.languages'), x.t('d.lang.all'), [
        ranking(
          langs.map((l, i) => ({
            label: l.name,
            value: `${x.d(l.pct)} %`,
            sub: x.t('d.lang.linesN', { n: x.n(l.lines) }),
            share: l.pct / top,
            to: keyOf('lang', l.name),
            lead: String(i + 1),
          })),
        ),
      ]);
    }
    case 'badges': {
      const badges = x.b.profile.badges;
      return badges.length
        ? view('badges', x.t('slide.badges'), x.t('home.detail.badges'), [
            list(
              badges.map((e) => ({
                label: label(x, `badge.${e.id}`, e.id),
                sub: label(x, `badge.${e.id}.rule`, e.id, 'description'),
                value: x.t(`rarity.${e.rarity}`),
                to: keyOf('badge', e.id),
              })),
            ),
          ])
        : null;
    }
  }
}

/** Every key the sheet of a card can reach. */
export const resolveSummary = (x: Ctx, key: string): DetailView | null =>
  Object.hasOwn(SUMMARY_TONE, key) ? summaryView(x, key as SummaryKind) : viewFor(x, key);
