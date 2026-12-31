import type { SummaryRow } from '../../../data/site.types';
import type { Range } from './stats.types';

export const inRange = (m: string, r: Range): boolean =>
  (r.from === null || m >= r.from) && (r.to === null || m <= r.to);

export function monthsOf(rows: readonly SummaryRow[]): string[] {
  const s = new Set<string>();
  for (const r of rows) for (const v of Object.values(r.repos)) for (const m of Object.keys(v.months)) s.add(m);
  return [...s].sort();
}

const shift = (m: string, n: number): string => {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
export const monthShift = shift;

/** The stretches the dashboard offers: the last twelve months with data, each calendar year and everything. */
export function rangesFor(months: readonly string[]): Range[] {
  if (!months.length) return [{ id: 'all', from: null, to: null }];
  const last = months[months.length - 1] as string;
  const years = [...new Set(months.map((m) => m.slice(0, 4)))].sort().reverse();
  return [
    { id: 'last12', from: shift(last, -11), to: last },
    ...years.map((y) => ({ id: y, from: `${y}-01`, to: `${y}-12` })),
    { id: 'all', from: null, to: null },
  ];
}

/** The stretch right before `r`, of the same length, to measure the change. Null when there is none to compare with. */
export function previous(r: Range, months: readonly string[]): Range | null {
  if (!months.length || r.id === 'all') return null;
  const from = r.from as string;
  const to = r.to as string;
  const len =
    (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5)) + 1;
  const pTo = shift(from, -1);
  const pFrom = shift(pTo, -(len - 1));
  return months.some((m) => m <= pTo) ? { id: `prev-${r.id}`, from: pFrom, to: pTo } : null;
}

export interface Totals {
  commits: number;
  additions: number;
  deletions: number;
  people: number;
  repos: number;
  prs: number;
  reviews: number;
}

/** The sums of a range. Pull requests and reviews are only known as totals of the whole history, so they do not depend on the range. */
export function totals(rows: readonly SummaryRow[], r: Range): Totals {
  const repos = new Set<string>();
  let commits = 0;
  let additions = 0;
  let deletions = 0;
  let people = 0;
  let prs = 0;
  let reviews = 0;
  for (const p of rows) {
    let any = false;
    for (const [name, v] of Object.entries(p.repos)) {
      let n = 0;
      for (const [m, c] of Object.entries(v.months)) if (inRange(m, r)) n += c;
      if (!n) continue;
      any = true;
      repos.add(name);
      commits += n;
      // Lines are not known by month: a repository counts in proportion to the share of its commits that fall in the range.
      const share = v.commits ? n / v.commits : 0;
      additions += v.additions * share;
      deletions += v.deletions * share;
    }
    if (any) {
      people++;
      prs += p.prs;
      reviews += p.reviews;
    }
  }
  return {
    commits,
    additions: Math.round(additions),
    deletions: Math.round(deletions),
    people,
    repos: repos.size,
    prs,
    reviews,
  };
}

/** Commits by month over the range, without gaps. */
export function monthly(
  rows: readonly SummaryRow[],
  r: Range,
  months: readonly string[],
): { month: string; commits: number }[] {
  if (!months.length) return [];
  const from = r.from ?? (months[0] as string);
  const to = r.to ?? (months[months.length - 1] as string);
  const map = new Map<string, number>();
  for (const p of rows)
    for (const v of Object.values(p.repos))
      for (const [m, c] of Object.entries(v.months)) if (inRange(m, r)) map.set(m, (map.get(m) ?? 0) + c);
  const out: { month: string; commits: number }[] = [];
  for (let m = from; m <= to && out.length < 600; m = shift(m, 1)) out.push({ month: m, commits: map.get(m) ?? 0 });
  return out;
}

/** Commits by year and month over all the history: the rows of the heat map. */
export function heat(rows: readonly SummaryRow[]): { years: string[]; cells: Record<string, number[]>; max: number } {
  const cells: Record<string, number[]> = {};
  let max = 0;
  for (const p of rows)
    for (const v of Object.values(p.repos))
      for (const [m, c] of Object.entries(v.months)) {
        const y = m.slice(0, 4);
        const i = Number(m.slice(5)) - 1;
        (cells[y] ??= new Array<number>(12).fill(0))[i]! += c;
        max = Math.max(max, cells[y]![i]!);
      }
  return { years: Object.keys(cells).sort().reverse(), cells, max };
}

export interface RepoStat {
  name: string;
  commits: number;
  people: number;
}
export function topRepos(rows: readonly SummaryRow[], r: Range, n = 6): RepoStat[] {
  const map = new Map<string, { commits: number; people: Set<string> }>();
  for (const p of rows)
    for (const [name, v] of Object.entries(p.repos)) {
      let c = 0;
      for (const [m, k] of Object.entries(v.months)) if (inRange(m, r)) c += k;
      if (!c) continue;
      const e = map.get(name) ?? { commits: 0, people: new Set<string>() };
      e.commits += c;
      e.people.add(p.id);
      map.set(name, e);
    }
  return [...map]
    .map(([name, e]) => ({ name, commits: e.commits, people: e.people.size }))
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
    .slice(0, n);
}

export interface RankRow {
  id: string;
  name: string;
  commits: number;
}
export function ranking(rows: readonly SummaryRow[], r: Range, n = 8): RankRow[] {
  return rows
    .map((p) => {
      let c = 0;
      for (const v of Object.values(p.repos)) for (const [m, k] of Object.entries(v.months)) if (inRange(m, r)) c += k;
      return { id: p.id, name: p.name, commits: c };
    })
    .filter((x) => x.commits > 0)
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
    .slice(0, n);
}

export const statusCounts = (rows: readonly SummaryRow[]): Record<SummaryRow['status'], number> =>
  rows.reduce((a, p) => ({ ...a, [p.status]: a[p.status] + 1 }), { activa: 0, pasada: 0, puntual: 0 });

/** Percentage change between two numbers; null when there is nothing to compare with. */
export const change = (now: number, before: number | null): number | null =>
  before === null || before <= 0 ? null : Math.round(((now - before) / before) * 100);

export interface HealthNote {
  id:
    | 'demo'
    | 'noProviders'
    | 'linksOnly'
    | 'noKeyProxy'
    | 'staleSync'
    | 'noRepo'
    | 'noSummary'
    | 'noPeople'
    | 'unreadableConfig';
  tone: 'warning' | 'danger' | 'info';
  page: 'signin' | 'sync' | 'data' | 'people' | 'dashboard' | 'changes';
  vars?: Record<string, string | number>;
}

/** An instance that offers «Sign in as…» with test roles: a demonstration site, or a real one that also publishes a demo person. */
export const isDemo = (cfg: { demo: boolean; demoId: string | null }): boolean => cfg.demo || !!cfg.demoId;

/** What deserves the administrator's attention on this instance, from what the site publishes. Nothing is invented: each note names a fact. */
export function healthNotes(i: {
  demo: boolean;
  encrypted: boolean;
  keyProxy: boolean;
  providers: number;
  repository: string | null;
  generatedAt: string;
  people: number;
  hasSummary: boolean;
  now: Date;
  configReadable: boolean;
  personalLinks?: false;
}): HealthNote[] {
  const out: HealthNote[] = [];
  // A demonstration is not misconfigured: it is entered with the test roles, so its only note is a neutral one that says so.
  if (i.demo) return [{ id: 'demo', tone: 'info', page: 'dashboard' }];
  // With personal links an encrypted site is still entered without a provider.
  if (!i.providers)
    out.push(
      i.encrypted && i.personalLinks !== false
        ? { id: 'linksOnly', tone: 'warning', page: 'signin' }
        : { id: 'noProviders', tone: 'danger', page: 'signin' },
    );
  if (i.encrypted && !i.keyProxy) out.push({ id: 'noKeyProxy', tone: 'danger', page: 'signin' });
  const days = Math.floor((i.now.getTime() - new Date(i.generatedAt).getTime()) / 86_400_000);
  if (Number.isFinite(days) && days > 35) out.push({ id: 'staleSync', tone: 'warning', page: 'sync', vars: { days } });
  if (!i.repository) out.push({ id: 'noRepo', tone: 'warning', page: 'sync' });
  if (!i.people) out.push({ id: 'noPeople', tone: 'warning', page: 'data' });
  if (!i.encrypted && !i.hasSummary && i.people) out.push({ id: 'noSummary', tone: 'info', page: 'sync' });
  if (!i.configReadable && i.repository) out.push({ id: 'unreadableConfig', tone: 'info', page: 'changes' });
  return out;
}

export interface Comparison {
  current: Range;
  previous: Range;
  /** The stretch was cut to the months that have ended. */ partial: boolean;
}

/**
 * What the change of a stretch is measured on. A stretch that reaches the month the data was read in is still running: only its
 * whole months are compared, with the same months a year before, never with a whole year.
 */
export function comparison(r: Range, months: readonly string[], readIn: string): Comparison | null {
  if (r.from === null || r.to === null) return null;
  if (r.to < readIn) {
    const before = previous(r, months);
    return before ? { current: r, previous: before, partial: false } : null;
  }
  const to = shift(readIn, -1);
  if (to < r.from) return null;
  const before: Range = { id: `prev-${r.id}`, from: shift(r.from, -12), to: shift(to, -12) };
  return months.some((m) => m <= (before.to as string))
    ? { current: { ...r, to }, previous: before, partial: true }
    : null;
}
