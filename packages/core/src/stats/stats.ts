import { dayOf, inPeriod } from '../activity/period';
import { publicLogin } from '../shared/security';
import type { PersonEvents, PipelineEvent, ResolvedPeriod } from '../activity/events.types';

export interface LocalTime {
  date: string; // YYYY-MM-DD in the chosen time zone
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = lunes
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short',
    });
    fmtCache.set(tz, f);
  }
  return f;
}
const WD: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export function localTime(iso: string, tz: string): LocalTime {
  const parts = formatter(tz).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return {
    date: `${g('year')}-${g('month')}-${g('day')}`,
    hour: Number(g('hour')), minute: Number(g('minute')), second: Number(g('second')),
    weekday: WD[g('weekday')] ?? 0,
  };
}

export interface RankedItem { name: string; value: number }
export interface Stats {
  periodLabel: string;
  'volume.commits': number;
  'volume.additions': number;
  'volume.deletions': number;
  'volume.net': number;
  'volume.files': number;
  'volume.repos': number;
  'volume.activeDays': number;
  'volume.perDay': number;
  'volume.monthly': { month: string; commits: number }[];
  'rhythm.hours': number[];
  'rhythm.weekdays': number[];
  'rhythm.peakHour': number;
  'rhythm.nightPct': number;
  'rhythm.dawnPct': number;
  'rhythm.weekendPct': number;
  'rhythm.earliest': string | null;
  'rhythm.latest': string | null;
  'streak.longest': number;
  'streak.start': string | null;
  'streak.end': string | null;
  'calendar.days': Record<string, number>;
  'calendar.busiest': { date: string; commits: number } | null;
  'code.languages': { name: string; lines: number; pct: number }[];
  'code.languagesEstimated': boolean;
  /** Per language: repositories where it was written (with lines) and lines per month. Absent in earlier bundles. */
  'code.langDetail'?: Record<string, LangDetail>;
  'code.langCount': number;
  'code.repos': { name: string; commits: number; additions: number }[];
  'code.biggest': { sha: string; repo: string; additions: number; deletions: number; files: number; date: string; message: string } | null;
  'code.deleteRatio': number;
  'code.avgLines': number;
  'text.words': { word: string; count: number }[];
  'text.types': { fix: number; feat: number; docs: number; refactor: number; other: number };
  'text.fixPct': number;
  'text.conventionalPct': number;
  'text.avgLen': number;
  'text.maxLen': number;
  'text.wip': number;
  'collab.prsOpened': number | null;
  'collab.prsMerged': number | null;
  /** Of the PRs opened in the period, how many are merged. Absent in bundles generated with earlier versions. */
  'collab.prsOpenedMerged'?: number | null;
  'collab.reviewsGiven': number | null;
  'collab.reviewsReceived': number | null;
  'collab.avgFirstReviewHours': number | null;
  'collab.network': { login: string; count: number }[] | null;
  'collab.issuesOpened': number | null;
  'collab.issuesClosed': number | null;
  'delivery.pipelines': number | null;
  'delivery.successPct': number | null;
  'delivery.fixed': number | null;
  /** Pipelines per month (green and failed). Absent in bundles generated with earlier versions. */
  'delivery.monthly'?: DeliveryMonth[] | null;
  /** Repositories with the most failed pipelines (up to 6). */
  'delivery.repos'?: DeliveryRepo[] | null;
  /** Time a pipeline took to go back to green after a broken one, in hours. */
  'delivery.recovery'?: DeliveryRecovery | null;
  /** Average duration of a pipeline, in seconds. */
  'delivery.avgDurationSec'?: number | null;
  /** First half against the second of the period; with the period in progress, of the days elapsed until `until`. */
  'growth': { first: HalfStats; second: HalfStats; until?: string } | null;
  'burst.top20Share': number;
  'trivia': { palindrome: boolean; sunday: boolean; newYear: boolean; christmas: boolean; newYearsEve: boolean; perseids: boolean; sameSecond: boolean; oneLineFix: boolean; maxRepoCommits: number; monthsWith20: number };
  /** Data of the modules by module identifier (plain JSON). */
  'ext': Record<string, unknown>;
}
export interface DeliveryMonth { month: string; ok: number; failed: number }
export interface DeliveryRepo { name: string; runs: number; failed: number }
export interface DeliveryRecovery { count: number; avgHours: number; medianHours: number; fastestHours: number; slowestHours: number }

/** Detail of continuous delivery from the pipelines of the period (each with repository, date and state). */
export function deliveryDetail(pipes: readonly PipelineEvent[], tz = 'UTC'): Pick<Stats, 'delivery.monthly' | 'delivery.repos' | 'delivery.recovery' | 'delivery.avgDurationSec'> {
  if (!pipes.length) return { 'delivery.monthly': null, 'delivery.repos': null, 'delivery.recovery': null, 'delivery.avgDurationSec': null };
  const months = new Map<string, DeliveryMonth>();
  const repos = new Map<string, DeliveryRepo>();
  for (const p of pipes) {
    const k = monthKey(dayOf(p.date, tz));
    const m = months.get(k) ?? { month: k, ok: 0, failed: 0 }; months.set(k, m);
    const r = repos.get(p.repo) ?? { name: p.repo, runs: 0, failed: 0 }; repos.set(p.repo, r);
    r.runs++;
    if (p.status === 'success') m.ok++; else if (p.status === 'failed') { m.failed++; r.failed++; }
  }
  // Time back to green: from the first failure of a run to the next green, repository by repository.
  const hours: number[] = [];
  const byRepo = new Map<string, PipelineEvent[]>();
  for (const p of pipes) { const l = byRepo.get(p.repo) ?? []; l.push(p); byRepo.set(p.repo, l); }
  for (const list of byRepo.values()) {
    let since: number | null = null;
    for (const p of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
      if (p.status === 'failed') { since ??= Date.parse(p.date); }
      else if (p.status === 'success' && since !== null) { hours.push((Date.parse(p.date) - since) / 3600000); since = null; }
    }
  }
  hours.sort((a, b) => a - b);
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const mid = hours.length ? (hours.length % 2 ? (hours[(hours.length - 1) / 2] as number) : ((hours[hours.length / 2 - 1] as number) + (hours[hours.length / 2] as number)) / 2) : 0;
  const timed = pipes.filter((p) => typeof p.durationSec === 'number' && p.durationSec > 0);
  return {
    'delivery.monthly': [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
    'delivery.repos': [...repos.values()].filter((r) => r.failed > 0).sort((a, b) => b.failed - a.failed || b.runs - a.runs || a.name.localeCompare(b.name)).slice(0, 6),
    'delivery.recovery': hours.length ? { count: hours.length, avgHours: r1(hours.reduce((t, v) => t + v, 0) / hours.length), medianHours: r1(mid), fastestHours: r1(hours[0] as number), slowestHours: r1(hours[hours.length - 1] as number) } : null,
    'delivery.avgDurationSec': timed.length ? Math.round(timed.reduce((t, p) => t + (p.durationSec as number), 0) / timed.length) : null,
  };
}

export interface HalfStats { commits: number; avgFirstReviewHours: number | null; langCount: number }

const STOP = new Set(('the and for with from this that into add use via por para con los las del una uno que como más mas not but are was were has have had will can fix feat chore docs refactor test update merge branch pull request commit de la el en y a un se lo al es su').split(' '));
const EXT: Record<string, string> = {};
export const LANGUAGE_BY_EXT: Record<string, string> = {
  php: 'PHP', js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript',
  mustache: 'Mustache', scss: 'SCSS', css: 'CSS', sass: 'SCSS', html: 'HTML', xml: 'XML', sql: 'SQL', py: 'Python', rb: 'Ruby',
  go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', c: 'C', h: 'C', cpp: 'C++', cs: 'C#', sh: 'Shell', yml: 'YAML', yaml: 'YAML',
  json: 'JSON', md: 'Markdown', vue: 'Vue', svelte: 'Svelte', swift: 'Swift', lua: 'Lua', ex: 'Elixir', elm: 'Elm', dart: 'Dart',
};
void EXT;

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);
const monthKey = (d: string) => d.slice(0, 7);

function longestStreak(days: string[]): { len: number; start: string | null; end: string | null } {
  const sorted = [...new Set(days)].sort();
  let best = { len: 0, start: null as string | null, end: null as string | null };
  let cur = 0; let curStart = ''; let prev = '';
  for (const d of sorted) {
    const next = prev ? new Date(Date.parse(prev) + 86400000).toISOString().slice(0, 10) : '';
    if (prev && d === next) cur++; else { cur = 1; curStart = d; }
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
  const avg = pulls.length ? pulls.reduce((t, p) => t + hoursBetween(p.createdAt, p.firstReviewAt as string), 0) / pulls.length : null;
  return { commits: cs.length, avgFirstReviewHours: avg === null ? null : Math.round(avg * 10) / 10, langCount: langs.size };
}

/**
 * Version of what the statistics mean. Raise it when a change makes the same activity give other figures: the years archived with
 * an earlier one are reported, and rebuilt on request. `stats-version.test.ts` fails until it is raised.
 */
export const STATS_VERSION = 1;

export interface ComputeOptions {
  tz?: string; me?: string[];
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
  const langRepo = new Map<string, Map<string, number>>(); const langMonth = new Map<string, Map<string, number>>();
  const words = new Map<string, number>();
  const types = { fix: 0, feat: 0, docs: 0, refactor: 0, other: 0 };
  let conv = 0; let msgLen = 0; let maxLen = 0; let wip = 0; let oneLineFix = false; let sameSecond = false;
  const seenSecond = new Set<string>();
  const trivia = { palindrome: false, sunday: false, newYear: false, christmas: false, newYearsEve: false, perseids: false };
  let earliest: { m: number; label: string } | null = null; let latest: { m: number; label: string } | null = null;
  let night = 0; let dawn = 0; let weekend = 0; let biggest: Stats['code.biggest'] = null;
  const langEstimated = !!events.langsEstimated;

  for (const { c, t } of commits) {
    days[t.date] = (days[t.date] ?? 0) + 1;
    hours[t.hour]++; weekdays[t.weekday]++;
    monthly.set(monthKey(t.date), (monthly.get(monthKey(t.date)) ?? 0) + 1);
    const r = repos.get(c.repo) ?? { commits: 0, additions: 0 };
    r.commits++; r.additions += c.additions; repos.set(c.repo, r);
    for (const [k, v] of Object.entries(c.langs ?? {})) {
      langs.set(k, (langs.get(k) ?? 0) + v);
      const lr = langRepo.get(k) ?? new Map<string, number>(); lr.set(c.repo, (lr.get(c.repo) ?? 0) + v); langRepo.set(k, lr);
      const lm = langMonth.get(k) ?? new Map<string, number>(); lm.set(monthKey(t.date), (lm.get(monthKey(t.date)) ?? 0) + v); langMonth.set(k, lm);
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
    msgLen += first.length; maxLen = Math.max(maxLen, msg.length);
    const m = /^(fix|feat|docs|chore|refactor|test|style|perf|ci|build)(\(.+?\))?!?:/i.exec(first);
    if (m) conv++;
    const kind = (m?.[1] ?? /^(fix|add|feat|docs|refactor)/i.exec(first)?.[1] ?? '').toLowerCase();
    if (kind === 'fix') types.fix++; else if (kind === 'feat' || kind === 'add') types.feat++; else if (kind === 'docs') types.docs++; else if (kind === 'refactor') types.refactor++; else types.other++;
    if (/\bwip\b/i.test(first)) wip++;
    if (c.additions + c.deletions <= 1 && kind === 'fix') oneLineFix = true;
    for (const w of first.toLowerCase().replace(/^[a-z]+(\(.+?\))?!?:/, '').split(/[^a-záéíóúñü0-9_]+/)) {
      if (w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)) words.set(w, (words.get(w) ?? 0) + 1);
    }
    if (kind) words.set(kind, (words.get(kind) ?? 0) + 1);
    if (!biggest || c.additions + c.deletions > biggest.additions + biggest.deletions) {
      biggest = { sha: c.sha.slice(0, 7), repo: c.repo, additions: c.additions, deletions: c.deletions, files: c.files, date: t.date, message: first.slice(0, 80) };
    }
    const hh = String(t.hour).padStart(2, '0'); const mi = String(t.minute).padStart(2, '0');
    if (hh === mi.split('').reverse().join('')) trivia.palindrome = true;
    if (t.weekday === 6) trivia.sunday = true;
    const md = t.date.slice(5);
    if (md === '01-01') trivia.newYear = true;
    if (md === '12-25') trivia.christmas = true;
    if ((md === '12-31' && t.hour >= 20) || (md === '01-01' && t.hour < 6)) trivia.newYearsEve = true;
    if (md === '08-12' && t.hour >= 2 && t.hour < 4) trivia.perseids = true;
    const sk = `${c.date.slice(0, 19)}`;
    if (seenSecond.has(sk)) sameSecond = true; seenSecond.add(sk);
  }

  const activeDays = Object.keys(days).length;
  const streak = longestStreak(Object.keys(days));
  const sortedDays = Object.entries(days).sort((a, b) => b[1] - a[1]);
  const top20 = sortedDays.slice(0, 20).reduce((t, [, n]) => t + n, 0);
  const langTotal = [...langs.values()].reduce((t, v) => t + v, 0);
  const languages = [...langs.entries()].sort((a, b) => b[1] - a[1]).map(([name, lines]) => ({ name, lines, pct: pct(lines, langTotal) }));
  const wordList = [...words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([word, count]) => ({ word, count }));
  const repoList = [...repos.entries()].sort((a, b) => b[1].commits - a[1].commits).map(([name, v]) => ({ name, ...v }));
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
  const received = pulls.reduce((t, p) => t + p.reviewers.filter((x) => !me.has(publicLogin(x).toLowerCase())).length, 0);
  const netMap = new Map<string, number>();
  for (const r of given) netMap.set(publicLogin(r.author), (netMap.get(publicLogin(r.author)) ?? 0) + 1);
  for (const p of pulls) for (const rv of p.reviewers) if (!me.has(publicLogin(rv).toLowerCase())) netMap.set(publicLogin(rv), (netMap.get(publicLogin(rv)) ?? 0) + 1);
  const withFirst = pulls.filter((p) => p.firstReviewAt);
  const avgFirst = withFirst.length ? Math.round((withFirst.reduce((t, p) => t + hoursBetween(p.createdAt, p.firstReviewAt as string), 0) / withFirst.length) * 10) / 10 : null;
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
    const startD = Date.parse(period.start); const endD = Date.parse(last);
    const mid = new Date((startD + endD) / 2).toISOString().slice(0, 10);
    const midNext = new Date(Date.parse(mid) + 86400000).toISOString().slice(0, 10);
    growth = { first: halfStats(events, period.start, mid, tz), second: halfStats(events, midNext, last, tz), ...(until ? { until } : {}) };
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
    'code.langDetail': languageDetail(languages.slice(0, 8).map((l) => l.name), langRepo, langMonth),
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
    'collab.network': hasCollab ? [...netMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([login, count]) => ({ login: opts.labels?.get(login.toLowerCase()) ?? login, count })) : null,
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

export interface LangDetail { repos: { name: string; lines: number }[]; monthly: { month: string; lines: number }[] }

function languageDetail(names: string[], byRepo: Map<string, Map<string, number>>, byMonth: Map<string, Map<string, number>>): Record<string, LangDetail> {
  const out: Record<string, LangDetail> = {};
  for (const n of names) {
    out[n] = {
      repos: [...(byRepo.get(n) ?? [])].map(([name, lines]) => ({ name, lines })).sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name)).slice(0, 8),
      monthly: [...(byMonth.get(n) ?? [])].map(([month, lines]) => ({ month, lines })).sort((a, b) => a.month.localeCompare(b.month)),
    };
  }
  return out;
}
