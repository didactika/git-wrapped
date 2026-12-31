import { inPeriod } from '../activity/period';
import { publicLogin } from '../shared/security';
import type { PersonEvents } from '../activity/events.types';
import type { ResolvedPeriod } from '../activity/period.types';
import type { HalfStats, Stats } from './stats.types';
import { localTime } from '../activity/local-time';
import { monthKey, deliveryDetail } from './delivery';
import { languageDetail } from './languages';

const STOP = new Set(
  'the and for with from this that into add use via por para con los las del una uno que como más mas not but are was were has have had will can fix feat chore docs refactor test update merge branch pull request commit de la el en y a un se lo al es su'.split(
    ' ',
  ),
);

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);

function longestStreak(days: string[]): { len: number; start: string | null; end: string | null } {
  const sorted = [...new Set(days)].sort();
  let best = { len: 0, start: null as string | null, end: null as string | null };
  let cur = 0;
  let curStart = '';
  let prev = '';
  for (const d of sorted) {
    const next = prev ? new Date(Date.parse(prev) + 86400000).toISOString().slice(0, 10) : '';
    if (prev && d === next) cur++;
    else {
      cur = 1;
      curStart = d;
    }
    if (cur > best.len) best = { len: cur, start: curStart, end: d };
    prev = d;
  }
  return best;
}

function hoursBetween(a: string, b: string): number {
  return (Date.parse(b) - Date.parse(a)) / 3600000;
}

function halfStats(events: PersonEvents, from: string, to: string, tz: string): HalfStats {
  const cs = events.commits.filter((c) => inPeriod(localTime(c.date, tz).date, from, to));
  const langs = new Set<string>();
  for (const c of cs) for (const k of Object.keys(c.langs ?? {})) langs.add(k);
  const pulls = events.pulls.filter((p) => inPeriod(p.createdAt, from, to, tz) && p.firstReviewAt);
  const avg = pulls.length
    ? pulls.reduce((t, p) => t + hoursBetween(p.createdAt, p.firstReviewAt as string), 0) / pulls.length
    : null;
  return {
    commits: cs.length,
    avgFirstReviewHours: avg === null ? null : Math.round(avg * 10) / 10,
    langCount: langs.size,
  };
}

/**
 * Version of what the statistics mean. Raise it when a change makes the same activity give other figures: the years archived with
 * an earlier one are reported, and rebuilt on request. `stats-version.test.ts` fails until it is raised.
 */
export const STATS_VERSION = 2;

export interface ComputeOptions {
  tz?: string;
  me?: string[];
  /** Day of the build (YYYY-MM-DD, in `tz`): a period not yet over is split by the days elapsed. */
  asOf?: string;
  /** Name shown instead of a user (in lower case) when that one is an opaque identifier, such as the Bitbucket account_id. */
  labels?: ReadonlyMap<string, string>;
}

/** Computes all the statistics of a person for a period. Returns null where there are no data. */
export function computeStats(events: PersonEvents, period: ResolvedPeriod, opts: ComputeOptions = {}): Stats {
  const tz = opts.tz ?? 'UTC';
  // Compared and published without the domain: some platforms identify accounts by the e-mail address, which is never published.
  const me = new Set((opts.me ?? []).map((s) => publicLogin(s).toLowerCase()));
  const commits = events.commits
    .map((c) => ({ c, t: localTime(c.date, tz) }))
    .filter((x) => inPeriod(x.t.date, period.start, period.end) && !x.c.merge);

  const additions = commits.reduce((t, x) => t + x.c.additions, 0);
  const deletions = commits.reduce((t, x) => t + x.c.deletions, 0);
  const files = commits.reduce((t, x) => t + x.c.files, 0);
  const days: Record<string, number> = {};
  const hours = new Array(24).fill(0) as number[];
  const weekdays = new Array(7).fill(0) as number[];
  const monthly = new Map<string, number>();
  const repos = new Map<string, { commits: number; additions: number }>();
  const langs = new Map<string, number>();
  const langRepo = new Map<string, Map<string, number>>();
  const langMonth = new Map<string, Map<string, number>>();
  const words = new Map<string, number>();
  const types = { fix: 0, feat: 0, docs: 0, refactor: 0, other: 0 };
  let conv = 0;
  let msgLen = 0;
  let maxLen = 0;
  let wip = 0;
  let oneLineFix = false;
  let sameSecond = false;
  const seenSecond = new Set<string>();
  const trivia = {
    palindrome: false,
    sunday: false,
    newYear: false,
    christmas: false,
    newYearsEve: false,
    perseids: false,
  };
  let earliest: { m: number; label: string } | null = null;
  let latest: { m: number; label: string } | null = null;
  let night = 0;
  let dawn = 0;
  let weekend = 0;
  let biggest: Stats['code.biggest'] = null;
  const langEstimated = !!events.langsEstimated;

  for (const { c, t } of commits) {
    days[t.date] = (days[t.date] ?? 0) + 1;
    hours[t.hour]++;
    weekdays[t.weekday]++;
    monthly.set(monthKey(t.date), (monthly.get(monthKey(t.date)) ?? 0) + 1);
    const r = repos.get(c.repo) ?? { commits: 0, additions: 0 };
    r.commits++;
    r.additions += c.additions;
    repos.set(c.repo, r);
    for (const [k, v] of Object.entries(c.langs ?? {})) {
      langs.set(k, (langs.get(k) ?? 0) + v);
      const lr = langRepo.get(k) ?? new Map<string, number>();
      lr.set(c.repo, (lr.get(c.repo) ?? 0) + v);
      langRepo.set(k, lr);
      const lm = langMonth.get(k) ?? new Map<string, number>();
      lm.set(monthKey(t.date), (lm.get(monthKey(t.date)) ?? 0) + v);
      langMonth.set(k, lm);
    }
    if (t.hour >= 21 || t.hour < 5) night++;
    if (t.hour >= 5 && t.hour < 8) dawn++;
    if (t.weekday >= 5) weekend++;
    const minutes = t.hour * 60 + t.minute;
    const lab = `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
    // The calendar day of the instance's time zone: the earliest is the closest to 00:00 and the latest the closest to 23:59.
    if (!earliest || minutes < earliest.m) earliest = { m: minutes, label: lab };
    if (!latest || minutes > latest.m) latest = { m: minutes, label: lab };
    const msg = c.message ?? '';
    const first = msg.split('\n')[0] ?? '';
    msgLen += first.length;
    maxLen = Math.max(maxLen, msg.length);
    const m = /^(fix|feat|docs|chore|refactor|test|style|perf|ci|build)(\(.+?\))?!?:/i.exec(first);
    if (m) conv++;
    const kind = (m?.[1] ?? /^(fix|add|feat|docs|refactor)/i.exec(first)?.[1] ?? '').toLowerCase();
    if (kind === 'fix') types.fix++;
    else if (kind === 'feat' || kind === 'add') types.feat++;
    else if (kind === 'docs') types.docs++;
    else if (kind === 'refactor') types.refactor++;
    else types.other++;
    if (/\bwip\b/i.test(first)) wip++;
    if (c.additions + c.deletions <= 1 && kind === 'fix') oneLineFix = true;
    for (const w of first
      .toLowerCase()
      .replace(/^[a-z]+(\(.+?\))?!?:/, '')
      .split(/[^a-záéíóúñü0-9_]+/)) {
      if (w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)) words.set(w, (words.get(w) ?? 0) + 1);
    }
    if (kind) words.set(kind, (words.get(kind) ?? 0) + 1);
    if (!biggest || c.additions + c.deletions > biggest.additions + biggest.deletions) {
      biggest = {
        sha: c.sha.slice(0, 7),
        repo: c.repo,
        additions: c.additions,
        deletions: c.deletions,
        files: c.files,
        date: t.date,
        message: first.slice(0, 80),
      };
    }
    const hh = String(t.hour).padStart(2, '0');
    const mi = String(t.minute).padStart(2, '0');
    if (hh === mi.split('').reverse().join('')) trivia.palindrome = true;
    if (t.weekday === 6) trivia.sunday = true;
    const md = t.date.slice(5);
    if (md === '01-01') trivia.newYear = true;
    if (md === '12-25') trivia.christmas = true;
    if ((md === '12-31' && t.hour >= 20) || (md === '01-01' && t.hour < 6)) trivia.newYearsEve = true;
    if (md === '08-12' && t.hour >= 2 && t.hour < 4) trivia.perseids = true;
    const sk = `${c.date.slice(0, 19)}`;
    if (seenSecond.has(sk)) sameSecond = true;
    seenSecond.add(sk);
  }

  const activeDays = Object.keys(days).length;
  const streak = longestStreak(Object.keys(days));
  const sortedDays = Object.entries(days).sort((a, b) => b[1] - a[1]);
  const top20 = sortedDays.slice(0, 20).reduce((t, [, n]) => t + n, 0);
  const langTotal = [...langs.values()].reduce((t, v) => t + v, 0);
  const languages = [...langs.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, lines]) => ({ name, lines, pct: pct(lines, langTotal) }));
  const wordList = [...words.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({ word, count }));
  const repoList = [...repos.entries()]
    .sort((a, b) => b[1].commits - a[1].commits)
    .map(([name, v]) => ({ name, ...v }));
  const monthsWith20 = [...monthly.values()].filter((n) => n >= 20).length;
  const n = commits.length;

  // Collaboration
  const hasCollab = events.pulls.length > 0 || events.reviews.length > 0;
  const within = (d: string): boolean => inPeriod(d, period.start, period.end, tz);
  // Each thing is counted by its own date: opened by the creation date, merged by the merge date and reviews by the review date.
  const pulls = events.pulls.filter((p) => within(p.createdAt));
  const merged = events.pulls.filter((p) => p.state === 'merged' && within(p.mergedAt ?? p.createdAt));
  const reviews = events.reviews.filter((r) => within(r.date));
  const given = reviews.filter((r) => !me.has(publicLogin(r.author).toLowerCase()));
  const received = pulls.reduce(
    (t, p) => t + p.reviewers.filter((x) => !me.has(publicLogin(x).toLowerCase())).length,
    0,
  );
  const netMap = new Map<string, number>();
  for (const r of given) netMap.set(publicLogin(r.author), (netMap.get(publicLogin(r.author)) ?? 0) + 1);
  for (const p of pulls)
    for (const rv of p.reviewers)
      if (!me.has(publicLogin(rv).toLowerCase())) netMap.set(publicLogin(rv), (netMap.get(publicLogin(rv)) ?? 0) + 1);
  const withFirst = pulls.filter((p) => p.firstReviewAt);
  const avgFirst = withFirst.length
    ? Math.round(
        (withFirst.reduce((t, p) => t + hoursBetween(p.createdAt, p.firstReviewAt as string), 0) / withFirst.length) *
          10,
      ) / 10
    : null;
  const issues = events.issues.filter((i) => within(i.createdAt));
  const closedIssues = events.issues.filter((i) => i.closedAt && within(i.closedAt));

  // Entrega
  const pipes = events.pipelines.filter((p) => within(p.date));
  const ok = pipes.filter((p) => p.status === 'success').length;

  // Growth: first half against the second. With the period in progress, a half-done second half is not compared with a whole first one.
  let growth: Stats['growth'] = null;
  if (n >= 20) {
    const until = opts.asOf && opts.asOf < period.end ? opts.asOf : undefined;
    const last = until ?? period.end;
    const startD = Date.parse(period.start);
    const endD = Date.parse(last);
    const mid = new Date((startD + endD) / 2).toISOString().slice(0, 10);
    const midNext = new Date(Date.parse(mid) + 86400000).toISOString().slice(0, 10);
    growth = {
      first: halfStats(events, period.start, mid, tz),
      second: halfStats(events, midNext, last, tz),
      ...(until ? { until } : {}),
    };
  }

  const mondayToFri = weekdays.slice(0, 5).reduce((t, v) => t + v, 0);
  void mondayToFri;

  return {
    periodLabel: period.label,
    'volume.commits': n,
    'volume.additions': additions,
    'volume.deletions': deletions,
    'volume.net': additions - deletions,
    'volume.files': files,
    'volume.repos': repos.size,
    'volume.activeDays': activeDays,
    'volume.perDay': Math.round((n / Math.max(1, daysBetween(period.start, period.end))) * 10) / 10,
    'volume.monthly': [...monthly.entries()].sort().map(([month, commits]) => ({ month, commits })),
    'rhythm.hours': hours,
    'rhythm.weekdays': weekdays,
    'rhythm.peakHour': n ? hours.indexOf(Math.max(...hours)) : 0,
    'rhythm.nightPct': pct(night, n),
    'rhythm.dawnPct': pct(dawn, n),
    'rhythm.weekendPct': pct(weekend, n),
    'rhythm.earliest': (earliest as { label: string } | null)?.label ?? null,
    'rhythm.latest': (latest as { label: string } | null)?.label ?? null,
    'streak.longest': streak.len,
    'streak.start': streak.start,
    'streak.end': streak.end,
    'calendar.days': days,
    'calendar.busiest': sortedDays[0] ? { date: sortedDays[0][0], commits: sortedDays[0][1] } : null,
    'code.languages': languages.slice(0, 8),
    'code.languagesEstimated': langEstimated,
    'code.langDetail': languageDetail(
      languages.slice(0, 8).map((l) => l.name),
      langRepo,
      langMonth,
    ),
    'code.langCount': languages.filter((l) => l.pct >= 3).length,
    'code.repos': repoList.slice(0, 8),
    'code.biggest': biggest,
    'code.deleteRatio': additions ? Math.round((deletions / additions) * 100) / 100 : 0,
    'code.avgLines': n ? Math.round((additions + deletions) / n) : 0,
    'text.words': wordList,
    'text.types': types,
    'text.fixPct': pct(types.fix, n),
    'text.conventionalPct': pct(conv, n),
    'text.avgLen': n ? Math.round(msgLen / n) : 0,
    'text.maxLen': maxLen,
    'text.wip': wip,
    'collab.prsOpened': hasCollab ? pulls.length : null,
    'collab.prsMerged': hasCollab ? merged.length : null,
    'collab.prsOpenedMerged': hasCollab ? pulls.filter((p) => p.state === 'merged').length : null,
    'collab.reviewsGiven': hasCollab ? given.length : null,
    'collab.reviewsReceived': hasCollab ? received : null,
    'collab.avgFirstReviewHours': avgFirst,
    'collab.network': hasCollab
      ? [...netMap.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([login, count]) => ({ login: opts.labels?.get(login.toLowerCase()) ?? login, count }))
      : null,
    'collab.issuesOpened': events.issues.length ? issues.length : null,
    'collab.issuesClosed': events.issues.length ? closedIssues.length : null,
    'delivery.pipelines': pipes.length ? pipes.length : null,
    'delivery.successPct': pipes.length ? pct(ok, pipes.length) : null,
    'delivery.fixed': pipes.length ? pipes.filter((p) => p.fixed).length : null,
    ...deliveryDetail(pipes, tz),
    growth,
    'burst.top20Share': n ? Math.round((top20 / n) * 100) / 100 : 0,
    trivia: { ...trivia, sameSecond, oneLineFix, maxRepoCommits: repoList[0]?.commits ?? 0, monthsWith20 },
    ext: events.ext ?? {},
  };
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
}
