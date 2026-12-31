import { parseAccountKey, publicLogin, type Person, localTime, dayOf, inPeriod } from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect/node';
import type { SummaryRow } from '../archive/summary.types';
import type { Shown } from './pipeline.types';

/** The user shown for a person. The Bitbucket account_id identifies, but is not shown. */
export const shownLogin = (p: Person): string | undefined => {
  const a = p.accounts[0];
  return a && a.platform !== 'bitbucket' ? publicLogin(a.login) : undefined;
};

/** The administrators that are published. A bare e-mail address is not a GitHub user: publishing its local part would name someone else. */
export const publicAdmins = (admins: string[]): string[] =>
  admins.filter((a) => a.includes('/') || !a.includes('@')).map(publicLogin);

/** Bitbucket account_id → name shown. */
export function accountLabels(names: ReadonlyMap<string, string>): Map<string, string> {
  const labels = new Map<string, string>();
  for (const [k, n] of names) {
    const a = parseAccountKey(k);
    if (a.platform === 'bitbucket') labels.set(a.login, publicLogin(n));
  }
  return labels;
}

/**
 * Summary of a person for the administration. Days and months are those of the time zone; with `window`, only what falls in it,
 * and with `shown`, only what is dated in a published year.
 */
export function summarize(
  a: Assembled,
  now: Date,
  tz = 'UTC',
  window?: { start: string; end: string },
  shown?: Shown,
): SummaryRow {
  const within = (d: string) =>
    (!window || inPeriod(d, window.start, window.end, tz)) &&
    (!shown || shown(Number(localTime(d, tz).date.slice(0, 4))));
  const repos: SummaryRow['repos'] = {};
  let first: string | null = null;
  let last: string | null = null;
  let total = 0;
  for (const c of a.events.commits) {
    if (!within(c.date)) continue;
    total++;
    if (c.merge) continue;
    const r = (repos[c.repo] ??= { commits: 0, additions: 0, deletions: 0, months: {} });
    r.commits++;
    r.additions += c.additions;
    r.deletions += c.deletions;
    const d = dayOf(c.date, tz);
    const m = d.slice(0, 7);
    r.months[m] = (r.months[m] ?? 0) + 1;
    if (!first || d < first) first = d;
    if (!last || d > last) last = d;
  }
  const idleDays = last ? (now.getTime() - Date.parse(last)) / 86400000 : 9999;
  const status = total <= 30 ? 'puntual' : idleDays > 120 ? 'pasada' : 'activa';
  return {
    id: a.person.id,
    name: a.person.name,
    login: shownLogin(a.person),
    status,
    first,
    last,
    prs: a.events.pulls.filter((p) => within(p.createdAt)).length,
    reviews: a.events.reviews.filter((r) => within(r.date)).length,
    repos,
  };
}
