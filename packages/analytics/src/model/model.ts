import {
  computeStats,
  isSafeId,
  publicLogin,
  resolvePeriod,
  type PersonEvents,
  type WrappedConfig,
} from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect';
import { MAX_LENGTH, TABLE_NAMES, type TableName } from './schema';
import type { Row } from './schema.types';
import type { Model } from './schema';
import { hash, text } from './text';

export interface ModelInput {
  cfg: Pick<WrappedConfig, 'title' | 'timezone' | 'period'>;
  assembled: Assembled[];
  instance: string;
  commitMessages: boolean;
  now: Date;
  log?: (m: string) => void;
}

const MAX_INT = 2147483647;
const int = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(-MAX_INT, Math.min(MAX_INT, Math.round(v))) : 0;
const optionalInt = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? int(v) : null);
const time = (v: string | null | undefined): Date | null => {
  const t = v ? Date.parse(v) : NaN;
  return Number.isFinite(t) && t >= 0 && t < 253402300800000 ? new Date(t) : null;
};
const id = (v: unknown) => text(v, MAX_LENGTH.id);
const name = (v: unknown) => text(v, MAX_LENGTH.name);
const short = (v: unknown) => text(v, MAX_LENGTH.short);

/**
 * Turns the people already merged (the same ones the site publishes) into the neutral model. It is deterministic: the same data give
 * the same rows, in the same order and with the same keys. People without commits, changes or reviews are not published on the
 * site and neither here.
 */
export function buildModel(o: ModelInput): Model {
  const rows = Object.fromEntries(TABLE_NAMES.map((t) => [t, []])) as unknown as Record<TableName, Row[]>;
  rows.instance.push({ title: name(o.cfg.title) });
  const published = o.assembled
    .filter((a) => a.events.commits.length || a.events.pulls.length || a.events.reviews.length)
    .sort((a, b) => (a.person.id < b.person.id ? -1 : 1));

  const repositories = new Set<string>();
  const languages = new Set<string>();
  const repo = (r: string): string => {
    const n = name(r);
    repositories.add(n);
    return n;
  };
  const seen = new Set<string>();
  const first = (key: string): boolean => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
  const ids = new Set<string>();
  /** Published user (lower case) → people who hold it: to know whose a reviewed change is. */
  const byLogin = new Map<string, Set<string>>();
  let undated = 0;

  for (const { person } of published) {
    if (!isSafeId(person.id)) throw new Error(`Invalid person identifier: “${person.id}”.`);
    if (ids.has(person.id.toLowerCase())) throw new Error(`Repeated person identifier: “${person.id}”.`);
    ids.add(person.id.toLowerCase());
    rows.person.push({ id: person.id, name: name(person.name) });
    for (const a of person.accounts) {
      const login = name(publicLogin(a.login));
      const host = a.host ? name(a.host.toLowerCase()) : null;
      const uid = hash(person.id, a.platform, host, login);
      if (!first(`account ${uid}`)) continue;
      rows.account.push({ uid, person_id: person.id, platform: short(a.platform), host, login });
      const key = login.toLowerCase();
      byLogin.set(key, (byLogin.get(key) ?? new Set()).add(person.id));
    }
  }

  const pullAuthor = new Map<string, string>();
  for (const { person, events } of published) {
    for (const k of events.commits) {
      const at = time(k.date);
      if (!at) {
        undated++;
        continue;
      }
      const repository = repo(k.repo);
      const sha = id(k.sha);
      if (!first(`commit ${JSON.stringify([repository, sha])}`)) continue;
      rows.commit.push({
        repository,
        sha,
        person_id: person.id,
        committed_at: at,
        additions: int(k.additions),
        deletions: int(k.deletions),
        changed_files: int(k.files),
        is_merge: !!k.merge,
        message: o.commitMessages ? text(k.message, MAX_LENGTH.text) : null,
      });
      const lines = new Map<string, number>();
      for (const [l, n] of Object.entries(k.langs ?? {})) lines.set(short(l), (lines.get(short(l)) ?? 0) + int(n));
      for (const [language, n] of lines) {
        languages.add(language);
        rows.commit_language.push({ repository, sha, language, line_count: n });
      }
    }
    for (const p of events.pulls) {
      const at = time(p.createdAt);
      if (!at) {
        undated++;
        continue;
      }
      const repository = repo(p.repo);
      const number = int(p.number);
      const key = JSON.stringify([repository, number]);
      if (!first(`pull ${key}`)) continue;
      pullAuthor.set(key, person.id);
      rows.pull_request.push({
        repository,
        number,
        person_id: person.id,
        state: short(p.state),
        created_at: at,
        merged_at: time(p.mergedAt),
        closed_at: time(p.closedAt),
        first_review_at: time(p.firstReviewAt),
        additions: int(p.additions),
        deletions: int(p.deletions),
      });
    }
    for (const i of events.issues) {
      const at = time(i.createdAt);
      if (!at) {
        undated++;
        continue;
      }
      const repository = repo(i.repo);
      const number = int(i.number);
      if (!first(`issue ${JSON.stringify([repository, number])}`)) continue;
      rows.issue.push({ repository, number, person_id: person.id, created_at: at, closed_at: time(i.closedAt) });
    }
  }

  // Reviews go after: they need to know whose each change is.
  const repeated = new Map<string, number>();
  const unique = (...parts: (string | number | boolean | null)[]): string => {
    const base = hash(...parts);
    const n = repeated.get(base) ?? 0;
    repeated.set(base, n + 1);
    return n ? hash(base, n) : base;
  };
  for (const { person, events } of published) {
    for (const r of events.reviews) {
      const at = time(r.date);
      if (!at) {
        undated++;
        continue;
      }
      const repository = repo(r.repo);
      const number = int(r.pr);
      const known = pullAuthor.get(JSON.stringify([repository, number]));
      // If the author is not a person of the instance (excluded, or off the list), their user is not stored.
      const candidates = byLogin.get(name(publicLogin(r.author)).toLowerCase());
      const author = known ?? (candidates?.size === 1 ? [...candidates][0]! : null);
      const state = short(r.state);
      rows.review.push({
        uid: unique('review', person.id, repository, number, at.toISOString(), state),
        repository,
        number,
        pull_request_number: known ? number : null,
        reviewer_id: person.id,
        author_id: author,
        submitted_at: at,
        state,
      });
    }
    for (const p of events.pipelines) {
      const at = time(p.date);
      if (!at) {
        undated++;
        continue;
      }
      const repository = repo(p.repo);
      const status = short(p.status);
      const duration = optionalInt(p.durationSec);
      rows.pipeline.push({
        uid: unique('pipeline', person.id, repository, at.toISOString(), status, duration, !!p.fixed),
        repository,
        person_id: person.id,
        ran_at: at,
        status,
        duration_seconds: duration,
        fixed: !!p.fixed,
      });
    }
  }

  const period = resolvePeriod(o.cfg.period, o.now, o.cfg.timezone);
  for (const { person, events } of published)
    rows.period_stats.push(
      periodRow(
        person.id,
        dated(events),
        person.accounts.map((a) => a.login),
        period,
        o.cfg.timezone,
      ),
    );

  rows.repository = [...repositories].sort().map((n) => ({ name: n }));
  rows.language = [...languages].sort().map((n) => ({ name: n }));
  if (undated) o.log?.(`warning: ${undated} records without a valid date are not exported`);
  return { instance: o.instance, rows };
}

/** Statistics do not accept dates that cannot be read. */
const dated = (e: PersonEvents): PersonEvents => ({
  ...e,
  commits: e.commits.filter((x) => time(x.date)),
  pulls: e.pulls.filter((x) => time(x.createdAt)),
  reviews: e.reviews.filter((x) => time(x.date)),
  issues: e.issues.filter((x) => time(x.createdAt)),
  pipelines: e.pipelines.filter((x) => time(x.date)),
});

function periodRow(
  personId: string,
  events: PersonEvents,
  me: string[],
  period: ReturnType<typeof resolvePeriod>,
  tz: string,
): Row {
  const s = computeStats(events, period, { tz, me });
  return {
    person_id: personId,
    period_label: short(period.label),
    start_date: period.start,
    end_date: period.end,
    commits: int(s['volume.commits']),
    additions: int(s['volume.additions']),
    deletions: int(s['volume.deletions']),
    changed_files: int(s['volume.files']),
    repositories: int(s['volume.repos']),
    active_days: int(s['volume.activeDays']),
    longest_streak: int(s['streak.longest']),
    pull_requests_opened: optionalInt(s['collab.prsOpened']),
    pull_requests_merged: optionalInt(s['collab.prsMerged']),
    reviews_given: optionalInt(s['collab.reviewsGiven']),
    reviews_received: optionalInt(s['collab.reviewsReceived']),
    issues_opened: optionalInt(s['collab.issuesOpened']),
    issues_closed: optionalInt(s['collab.issuesClosed']),
    pipelines: optionalInt(s['delivery.pipelines']),
    success_percent: typeof s['delivery.successPct'] === 'number' ? s['delivery.successPct'] : null,
  };
}
