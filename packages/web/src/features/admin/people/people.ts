import { HOSTNAME, PLATFORMS, SAFE_ID, accountKey as coreAccountKey, defaultHostOf, isPlatformId, isSafeId, normalizeHost, publicLogin, safeId } from '@git-wrapped/core';
import { ACCOUNT_PLATFORM_LIST, accountPlatformName, hostOfAccount } from '../shared/platforms';
import type { IndexAccount, IndexRow, SummaryRow } from '../../../data/site.types';
import { inRange, type Range } from '../shared/stats';
import { statusRank, type Status } from '../shared/status';
import type { Op } from '../shared/ops';
import { fold } from '../../../utils/text';

export type { Status };

export interface PersonRow {
  id: string; name: string; login: string;
  /** Null when the site publishes no summary of the person: nothing is assumed. */
  status: Status | null; first: string | null; last: string | null; prs: number; reviews: number;
  /** Commits in the range, and in the whole history. */
  commits: number; total: number;
  accounts: IndexAccount[]; repos: { name: string; commits: number }[]; byYear: Record<string, number>;
  /** Commits by month of the last twelve months of the range, for the small chart of the row. */
  spark: number[];
}

/** One row for every person of the published data. The index says who has which accounts; the summary says what they did. */
export function buildRows(index: readonly IndexRow[] | null, summary: readonly SummaryRow[] | null, r: Range, sparkMonths: readonly string[]): PersonRow[] {
  const sum = new Map((summary ?? []).map((s) => [s.id, s]));
  const rows: PersonRow[] = [];
  const ids = new Set<string>();
  for (const p of index ?? []) {
    const s = sum.get(p.id); ids.add(p.id);
    rows.push(row(p.id, p.name, p.login ?? (p.accounts?.[0]?.platform === 'bitbucket' ? '' : p.accounts?.[0]?.login) ?? '', p.accounts ?? (p.login ? [{ platform: 'github', login: p.login }] : []), s, p.commits, r, sparkMonths));
  }
  for (const s of summary ?? []) if (!ids.has(s.id)) rows.push(row(s.id, s.name, s.login ?? '', s.login ? [{ platform: 'github', login: s.login }] : [], s, 0, r, sparkMonths));
  return rows;
}
function row(id: string, name: string, login: string, accounts: IndexAccount[], s: SummaryRow | undefined, fallback: number, r: Range, spark: readonly string[]): PersonRow {
  const byYear: Record<string, number> = {}; const repos: { name: string; commits: number }[] = []; const month: Record<string, number> = {};
  let commits = 0; let total = 0;
  for (const [name, v] of Object.entries(s?.repos ?? {})) {
    let n = 0;
    for (const [m, c] of Object.entries(v.months)) { total += c; byYear[m.slice(0, 4)] = (byYear[m.slice(0, 4)] ?? 0) + c; month[m] = (month[m] ?? 0) + c; if (inRange(m, r)) n += c; }
    commits += n; if (n) repos.push({ name, commits: n });
  }
  repos.sort((a, b) => b.commits - a.commits);
  return { id, name, login, status: s?.status ?? null, first: s?.first ?? null, last: s?.last ?? null, prs: s?.prs ?? 0, reviews: s?.reviews ?? 0, commits: s ? commits : fallback, total: s ? total : fallback, accounts, repos, byYear, spark: spark.map((m) => month[m] ?? 0) };
}

/** 'any', 'several', a platform, or a platform and its server (`gitea@git.example.com`). */
export type AccountKind = string;
export type Activity = 'any' | 'recent' | 'quiet';
export interface Filters { q: string; status: ReadonlySet<Status>; accounts: AccountKind; activity: Activity; repo: string | null; pending: 'any' | 'changed' }
export const noFilters = (): Filters => ({ q: '', status: new Set(), accounts: 'any', activity: 'any', repo: null, pending: 'any' });
/** How many filters beside the search box are on: what the «Filters» button of a narrow screen shows. */
export const filterCount = (f: Filters): number => (f.status.size > 0 ? 1 : 0) + (f.accounts !== 'any' ? 1 : 0) + (f.activity !== 'any' ? 1 : 0) + (f.repo ? 1 : 0) + (f.pending !== 'any' ? 1 : 0);
export const isFiltered = (f: Filters): boolean => !!f.q.trim() || f.status.size > 0 || f.accounts !== 'any' || f.activity !== 'any' || !!f.repo || f.pending !== 'any';


/** Rows that pass the filters. `recent` means activity in the last 90 days up to `now`; `changed` keeps the ones the draft touches. */
export function filterRows(rows: readonly PersonRow[], f: Filters, now: Date, touched: ReadonlySet<string> = new Set()): PersonRow[] {
  const q = fold(f.q.trim());
  const limit = new Date(now.getTime() - 90 * 86_400_000).toISOString().slice(0, 10);
  return rows.filter((p) => {
    if (q && !fold(`${p.name} ${p.login} ${p.id} ${p.accounts.map((a) => a.login).join(' ')}`).includes(q)) return false;
    if (f.status.size && !(p.status && f.status.has(p.status))) return false;
    if (f.accounts === 'several' ? p.accounts.length < 2 : f.accounts !== 'any' && !hasKind(p.accounts, f.accounts)) return false;
    if (f.activity === 'recent' && !(p.last && p.last >= limit)) return false;
    if (f.activity === 'quiet' && p.last && p.last >= limit) return false;
    if (f.repo && !p.repos.some((x) => x.name === f.repo)) return false;
    if (f.pending === 'changed' && !touched.has(p.id)) return false;
    return true;
  });
}

export type SortKey = 'name' | 'status' | 'commits' | 'repos' | 'last' | 'accounts';
export function sortRows(rows: readonly PersonRow[], key: SortKey, dir: 1 | -1, locale: string): PersonRow[] {
  const cmp: Record<SortKey, (a: PersonRow, b: PersonRow) => number> = {
    name: (a, b) => a.name.localeCompare(b.name, locale), status: (a, b) => statusRank(a.status) - statusRank(b.status), commits: (a, b) => a.commits - b.commits,
    repos: (a, b) => a.repos.length - b.repos.length, last: (a, b) => (a.last ?? '').localeCompare(b.last ?? ''), accounts: (a, b) => a.accounts.length - b.accounts.length,
  };
  return [...rows].sort((a, b) => cmp[key](a, b) * dir || a.name.localeCompare(b.name, locale));
}

/* ----- accounts ----- */

export type AccountInput = { ok: true; account: IndexAccount } | { ok: false; reason: 'empty' | 'format' | 'host' | 'hostRequired' };
const PROFILE_URL = /^(?:https?:\/\/)?((?:(?:[a-z0-9-]+\.)+[a-z]{2,}|localhost)(?::\d{1,5})?)\/(.+)$/i;

/**
 * Reads an account of any platform of the catalogue as people write it: `octocat`, `@octocat`, a profile address or `host/user`.
 * A profile address of another platform with a server of its own changes the platform; an unknown server with GitHub means GitLab.
 */
export function parseAccount(input: string, platform: string, host = ''): AccountInput {
  let p = platform;
  const info = () => (isPlatformId(p) ? PLATFORMS[p].account : null);
  let acc = info();
  if (!acc) return { ok: false, reason: 'format' };
  let s = input.trim();
  if (!acc.email) s = s.replace(/^@/, '');
  if (!s) return { ok: false, reason: 'empty' };
  let h = normalizeHost(host);
  const url = acc.email ? null : PROFILE_URL.exec(s);
  if (url) {
    const uh = (url[1] as string).toLowerCase().replace(/^www\./, '');
    const path = ((url[2] as string).split(/[?#]/)[0] as string).replace(/\/+$/, '');
    const owner = ACCOUNT_PLATFORM_LIST.find((x) => x.defaultHost === uh);
    if (owner) { p = owner.id; h = ''; } else { if (acc.host === 'none' || (p === 'github' && h !== uh)) p = 'gitlab'; h = uh; }
    acc = info() as NonNullable<typeof acc>;
    s = p === 'github' ? (path.split('/')[0] as string) : path;
  }
  if (acc.prefix && !s.startsWith(acc.prefix)) s = acc.prefix + s;
  if (acc.host === 'none') h = '';
  else if (!h) { if (acc.host === 'required') return { ok: false, reason: 'hostRequired' }; }
  else if (!HOSTNAME.test(h)) return { ok: false, reason: 'host' };
  if (!new RegExp(acc.pattern).test(s)) return { ok: false, reason: 'format' };
  if (h === defaultHostOf(p)) h = '';
  return { ok: true, account: { platform: p, ...(h ? { host: h } : {}), login: s } };
}

/** The identity of an account: the same key the build uses, so Forgejo and Gitea accounts of one server are one. */
export const accountKey = (a: IndexAccount): string => coreAccountKey(a.platform, a.login, a.host);
/** The login, with its server in front when it is not the default one of the platform. */
export const accountLabel = (a: IndexAccount): string => {
  const h = hostOfAccount(a);
  return h && h !== defaultHostOf(a.platform) ? `${h}/${a.login}` : a.login;
};
/** Platform, server and login, for a tooltip. */
export const accountTitle = (a: IndexAccount, locale: string): string => [accountPlatformName(a.platform, locale), hostOfAccount(a), a.login].filter(Boolean).join(' · ');
/** An account as the configuration file writes it: without the server the platform has by default. */
export const writtenAccount = (a: IndexAccount): IndexAccount => ({ platform: a.platform, ...(a.host && normalizeHost(a.host) !== defaultHostOf(a.platform) ? { host: a.host } : {}), login: a.login });
/** The published data carries only the part before «@» of an address: written like that, the account would match nothing. */
export const partialAccount = (a: IndexAccount): boolean => !!(isPlatformId(a.platform) && PLATFORMS[a.platform].account?.email) && !/[@\\]/.test(a.login);

/** Which person already holds this account, if any. */
export function accountOwner(rows: readonly { accounts: IndexAccount[]; name: string; id: string }[], a: IndexAccount): { name: string; id: string } | null {
  const keys = new Set([accountKey(a), accountKey({ ...a, login: publicLogin(a.login) })]);
  return rows.find((p) => p.accounts.some((x) => keys.has(accountKey(x)))) ?? null;
}

/** The choices of the «Accounts» filter: the platforms present, one for each server when a platform is used on several. */
export function accountKinds(rows: readonly PersonRow[], locale: string): { value: string; label: string }[] {
  const seen = new Map<string, Set<string>>();
  for (const a of rows.flatMap((r) => r.accounts)) seen.set(a.platform, (seen.get(a.platform) ?? new Set()).add(hostOfAccount(a)));
  return [...seen].flatMap(([p, hosts]) => (hosts.size > 1 ? [...hosts].sort().map((h) => ({ value: `${p}@${h}`, label: `${accountPlatformName(p, locale)} · ${h}` })) : [{ value: p, label: accountPlatformName(p, locale) }]))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}
const hasKind = (accounts: readonly IndexAccount[], kind: string): boolean => {
  const [platform, host] = kind.split('@');
  return accounts.some((a) => a.platform === platform && (host === undefined || hostOfAccount(a) === host));
};

/** A free identifier for a new person, safe as a file name and an address. */
export function freshId(name: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((x) => x.toLowerCase()));
  const base = safeId(fold(name).replace(/\s+/g, '-')).toLowerCase().slice(0, 56) || 'person';
  let id = base; for (let n = 2; used.has(id.toLowerCase()) || !isSafeId(id); n++) id = `${base}-${n}`;
  return SAFE_ID.test(id) ? id : 'person';
}

/** People that look like one: same name, or the same login on two platforms. They are only suggestions. */
export function likelyDuplicates(rows: readonly PersonRow[]): [PersonRow, PersonRow][] {
  const out: [PersonRow, PersonRow][] = []; const seen = new Set<string>();
  const key = (p: PersonRow) => fold(p.name.replace(/\(.*?\)/g, '')).replace(/[^a-z0-9]+/g, ' ').trim();
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i] as PersonRow; const b = rows[j] as PersonRow;
    const sameName = key(a) !== '' && key(a) === key(b);
    const sameLogin = a.accounts.some((x) => b.accounts.some((y) => x.login.toLowerCase() === y.login.toLowerCase() && accountKey(x) !== accountKey(y)));
    if ((sameName || sameLogin) && !seen.has(`${a.id}|${b.id}`)) { seen.add(`${a.id}|${b.id}`); out.push([a, b]); if (out.length >= 20) return out; }
  }
  return out;
}

/* ----- the changes people actions write into the draft ----- */

export type PersonEntry = { id: string; name: string; accounts: { platform: string; host?: string; login: string }[]; aliases?: string[]; lang?: string };
const entry = writtenAccount;

type Written = readonly { id?: string; accounts?: IndexAccount[] }[];

/** Every name under which a person can be on the `exclude` list: as the file writes their accounts and as the site publishes them. */
export const loginsOf = (p: Pick<PersonRow, 'id' | 'accounts' | 'login'>, written: Written = []): string[] =>
  [...new Set([...(written.find((w) => w.id === p.id)?.accounts ?? []), ...p.accounts].map((a) => a.login).concat(p.login ? [p.login] : []).filter(Boolean))];

/** Leaves a person out of the Wrapped: their account goes to the `exclude` list, as the file writes it when it does. */
export const excludeOps = (p: Pick<PersonRow, 'id' | 'accounts' | 'login'>, written: Written = []): Op[] => {
  const login = loginsOf(p, written)[0];
  return login ? [{ k: 'add', file: 'config', key: 'exclude', value: login }] : [];
};
export const includeOps = (logins: readonly string[]): Op[] => logins.map((v) => ({ k: 'del' as const, file: 'config' as const, key: 'exclude', value: v }));

/** Joins two people into one: the first keeps its identifier, takes the accounts of the other and the other disappears. */
export function mergeOps(keep: PersonRow, other: PersonRow, configured: ReadonlySet<string>, name = keep.name, written: readonly { id?: string; accounts?: IndexAccount[] }[] = []): Op[] {
  // The published data has no «id», tenant or subject, and only the part before «@» of an address: what the file already says wins.
  const accountsOf = (p: PersonRow): IndexAccount[] => written.find((w) => w.id === p.id)?.accounts ?? p.accounts.map(entry);
  const seen = new Set<string>(); const accounts: IndexAccount[] = [];
  for (const a of [...accountsOf(keep), ...accountsOf(other)]) { const k = accountKey(a); if (!seen.has(k)) { seen.add(k); accounts.push(a); } }
  return [
    { k: 'upsert', file: 'config', key: 'people', id: keep.id, value: { id: keep.id, name, accounts } },
    ...(configured.has(other.id) ? [{ k: 'drop' as const, file: 'config' as const, key: 'people', id: other.id }] : []),
  ];
}

export function personOps(p: PersonEntry): Op[] {
  return [{ k: 'upsert', file: 'config', key: 'people', id: p.id, value: { id: p.id, name: p.name, accounts: p.accounts, ...(p.aliases?.length ? { aliases: p.aliases } : {}), ...(p.lang ? { lang: p.lang } : {}) } }];
}
