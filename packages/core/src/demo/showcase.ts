/**
 * The invented team of a site built with `demo: true` and no sources: what a public demonstration shows. One example person
 * with a different kind of year every year, so that each Wrapped tells its own story, and a few colleagues so that the
 * administration and the comparisons have something to say. Nobody and nothing here is real.
 */
import { rng } from './synthetic';
import type {
  CommitEvent,
  IssueEvent,
  PersonEvents,
  PipelineEvent,
  PullEvent,
  ReviewEvent,
} from '../activity/events.types';

/** The history of the demonstration starts here and grows with the calendar. */
export const SHOWCASE_FIRST_YEAR = 2022;
/** A reserved name (RFC 2606): a profile link of an invented account can never lead to a real one. */
export const SHOWCASE_HOST = 'git.example.com';

/** What one year of a person looks like. Shares go from 0 to 1. */
interface Year {
  /** Commits of the year, about. */
  commits: number;
  repos: string[];
  /** Weekend days compared with working days. */
  weekend: number;
  night: number;
  /** Commits packed into a few intense weeks. */
  sprints: number;
  /** Days in a row without a break, starting in May. */
  streak: number;
  /** Lines of a usual commit. */
  lines: number;
  deleted: number;
  fixes: number;
  pulls: number;
  /** Reviews given. */
  reviews: number;
  /** Hours until the first review of a pull request. */
  wait: number;
  issues: number;
  /** Pipeline runs, and how many of them bring a broken one back. */
  pipelines: number;
  repaired: number;
  peers: number;
  /** Dates and habits that a collection rewards. */
  moments: Moment[];
}

type Moment = 'newYear' | 'christmas' | 'newYearsEve' | 'perseids' | 'palindrome' | 'novel' | 'oneLine' | 'twins';

interface Member {
  id: string;
  name: string;
  login: string;
  /** null in the years without activity. */
  year: (year: number) => Year | null;
}

const LANGS: Record<string, Record<string, number>> = {
  'orbit-web': { TypeScript: 0.7, CSS: 0.2, HTML: 0.1 },
  'orbit-api': { Go: 0.85, SQL: 0.15 },
  'compass-cli': { Rust: 0.9, Shell: 0.1 },
  'lantern-docs': { Markdown: 0.9, YAML: 0.1 },
  'beacon-mobile': { Kotlin: 0.6, Swift: 0.4 },
  'atlas-data': { Python: 0.8, SQL: 0.2 },
  'harbor-infra': { HCL: 0.6, YAML: 0.3, Shell: 0.1 },
};
const ALL = Object.keys(LANGS);
const SUBJECTS = [
  'navigation menu',
  'sign-up form',
  'invoice export',
  'cache layer',
  'translations',
  'settings screen',
  'build pipeline',
  'search results',
  'permissions',
  'dashboard charts',
  'offline mode',
  'error messages',
  'rate limits',
  'keyboard shortcuts',
  'date picker',
  'import wizard',
  'audit log',
  'dark theme',
];
const VERBS = {
  fix: ['repair', 'handle empty', 'guard', 'correct'],
  feat: ['add', 'introduce', 'allow', 'show'],
  refactor: ['simplify', 'split', 'rename', 'tidy'],
  docs: ['explain', 'document', 'illustrate'],
  test: ['cover', 'pin down'],
  chore: ['upgrade', 'clean up'],
} as const;

const COLLEAGUES = ['nora-quill', 'milo-ferrant', 'iris-calder', 'otto-brisk', 'lena-marlow'];

const BASE: Year = {
  commits: 600,
  repos: ['orbit-web', 'orbit-api'],
  weekend: 0.15,
  night: 0.1,
  sprints: 0.1,
  streak: 8,
  lines: 40,
  deleted: 0.3,
  fixes: 0.2,
  pulls: 60,
  reviews: 70,
  wait: 9,
  issues: 15,
  pipelines: 80,
  repaired: 3,
  peers: 3,
  moments: [],
};
const year = (o: Partial<Year>): Year => ({ ...BASE, ...o });

/** The example person, one kind of year after another; after the last one the list starts again. */
const EXAMPLE_YEARS: Year[] = [
  // The first year: few repositories, everything in a handful of intense weeks, often at night.
  year({
    commits: 420,
    repos: ['orbit-web', 'lantern-docs'],
    sprints: 0.8,
    night: 0.45,
    weekend: 0.5,
    streak: 6,
    lines: 70,
    fixes: 0.05,
    pulls: 18,
    reviews: 6,
    wait: 26,
    issues: 4,
    pipelines: 0,
    repaired: 0,
    peers: 2,
    moments: ['oneLine', 'palindrome'],
  }),
  // Big pieces of work: few, large commits and a lot of old code removed.
  year({
    commits: 760,
    repos: ['orbit-api', 'atlas-data'],
    lines: 260,
    deleted: 0.45,
    fixes: 0.08,
    streak: 16,
    pulls: 44,
    reviews: 30,
    wait: 14,
    issues: 12,
    pipelines: 40,
    repaired: 2,
    peers: 3,
    moments: ['newYear', 'novel', 'christmas'],
  }),
  // The reviewer of the team: many more reviews than changes of their own, answered within hours.
  year({
    commits: 980,
    repos: ['orbit-web', 'orbit-api', 'lantern-docs'],
    lines: 35,
    streak: 24,
    night: 0.05,
    weekend: 0.05,
    pulls: 55,
    reviews: 340,
    wait: 2,
    issues: 20,
    pipelines: 70,
    repaired: 1,
    peers: 5,
    moments: ['perseids', 'twins'],
  }),
  // Everywhere at once and every week: the longest streaks and every repository.
  year({
    commits: 1780,
    repos: ALL,
    lines: 28,
    streak: 52,
    weekend: 0.03,
    night: 0.08,
    sprints: 0,
    fixes: 0.18,
    pulls: 190,
    reviews: 150,
    wait: 5,
    issues: 30,
    pipelines: 190,
    repaired: 4,
    peers: 5,
    moments: ['newYear', 'palindrome', 'oneLine', 'novel'],
  }),
  // The year of putting out fires: fixes, green pipelines and issues closed.
  year({
    commits: 1320,
    repos: ['orbit-web', 'orbit-api', 'harbor-infra', 'compass-cli', 'beacon-mobile'],
    lines: 45,
    deleted: 0.35,
    fixes: 0.45,
    streak: 34,
    night: 0.3,
    weekend: 0.2,
    pulls: 130,
    reviews: 120,
    wait: 3,
    issues: 92,
    pipelines: 260,
    repaired: 38,
    peers: 5,
    moments: ['newYear', 'christmas', 'newYearsEve', 'twins'],
  }),
];

const example: Member = {
  id: 'demo',
  name: 'Demo Persona',
  login: 'demo-user',
  year: (y) => EXAMPLE_YEARS[(y - SHOWCASE_FIRST_YEAR) % EXAMPLE_YEARS.length]!,
};

const colleague = (i: number, name: string, o: Partial<Year>, from = SHOWCASE_FIRST_YEAR, to = Infinity): Member => ({
  id: COLLEAGUES[i]!,
  name,
  login: COLLEAGUES[i]!.split('-')[0]!,
  year: (y) =>
    y < from || y > to
      ? null
      : year({ ...o, commits: Math.round((o.commits ?? BASE.commits) * (0.85 + ((y + i) % 4) * 0.1)) }),
});

const MEMBERS: Member[] = [
  example,
  colleague(0, 'Nora Quill', {
    commits: 1150,
    repos: ['orbit-api', 'harbor-infra', 'compass-cli'],
    pulls: 40,
    reviews: 330,
    streak: 21,
    weekend: 0.3,
  }),
  colleague(1, 'Milo Ferrant', {
    commits: 640,
    repos: ['orbit-web', 'beacon-mobile'],
    night: 0.5,
    weekend: 0.7,
    sprints: 0.8,
  }),
  colleague(
    2,
    'Iris Calder',
    { commits: 430, repos: ['lantern-docs', 'orbit-web'], lines: 9, fixes: 0.55, weekend: 0.6 },
    2023,
  ),
  colleague(
    3,
    'Otto Brisk',
    { commits: 520, repos: ['atlas-data', 'orbit-api'], lines: 280, issues: 40, weekend: 0.5 },
    SHOWCASE_FIRST_YEAR,
    2024,
  ),
  colleague(
    4,
    'Lena Marlow',
    { commits: 380, repos: ['beacon-mobile'], fixes: 0.35, repaired: 30, weekend: 0.4 },
    2025,
  ),
];

export interface ShowcasePerson {
  id: string;
  name: string;
  login: string;
  events: PersonEvents;
}

const DAY = 86_400_000;
const iso = (ms: number): string => new Date(ms).toISOString().replace('.000Z', 'Z');

/** One year of one person. The same year of the same person is always the same. */
function eventsOf(seed: number, p: Year, y: number, login: string): PersonEvents {
  const r = rng(seed);
  const pick = <T>(l: readonly T[]): T => l[Math.floor(r() * l.length)]!;
  const commits: CommitEvent[] = [];
  const start = Date.UTC(y, 0, 1);
  const days = (Date.UTC(y + 1, 0, 1) - start) / DAY;
  let n = 0;
  const commit = (
    day: number,
    hour: number,
    minute: number,
    o: { kind?: keyof typeof VERBS; lines?: number; message?: string; second?: number } = {},
  ) => {
    const repo = p.repos[Math.floor(Math.pow(r(), 1.5) * p.repos.length)]!;
    const kind =
      o.kind ?? (r() < p.fixes ? 'fix' : pick(['feat', 'feat', 'feat', 'refactor', 'docs', 'test', 'chore'] as const));
    const size = o.lines ?? Math.max(2, Math.round(p.lines * (0.2 + Math.pow(r(), 2) * 2.4) * (r() < 0.02 ? 7 : 1)));
    const deletions = Math.floor(size * p.deleted * (0.6 + r() * 0.8));
    const additions = Math.max(o.lines === undefined ? 1 : 0, size - deletions);
    commits.push({
      repo,
      sha: `${Math.floor(r() * 0xffffffff)
        .toString(16)
        .padStart(8, '0')}${(y * 10_000 + n++).toString(16).padStart(8, '0')}`,
      date: iso(start + day * DAY + ((hour * 60 + minute) * 60 + (o.second ?? Math.floor(r() * 60))) * 1000),
      additions,
      deletions,
      files: 1 + Math.floor(r() * (size > 300 ? 24 : 5)),
      message: o.message ?? `${kind}: ${pick(VERBS[kind])} ${pick(SUBJECTS)}`,
      langs: Object.fromEntries(Object.entries(LANGS[repo]!).map(([k, v]) => [k, Math.round(additions * v)])),
    });
  };
  const hour = () => (r() < p.night ? pick([21, 22, 22, 23, 0, 1]) : 8 + Math.floor(r() * 11));
  const sprintWeeks = [7, 8, 19, 40, 41];
  const streakFrom = 125;
  const weight: number[] = [];
  for (let d = 0; d < days; d++) {
    const wd = (new Date(start + d * DAY).getUTCDay() + 6) % 7;
    const month = new Date(start + d * DAY).getUTCMonth();
    weight.push((wd < 5 ? 1 : p.weekend) * (month === 7 ? 0.3 : month === 9 ? 1.4 : 1));
  }
  const total = weight.reduce((a, b) => a + b, 0);
  for (let d = 0; d < days; d++) {
    const sprint = sprintWeeks.includes(Math.floor(d / 7));
    const expected =
      (p.commits * (1 - p.sprints) * weight[d]!) / total +
      (sprint ? (p.commits * p.sprints) / (sprintWeeks.length * 7) : 0);
    let count = Math.floor(expected * (0.4 + r() * 1.2) + r() * 0.6);
    if (d >= streakFrom && d < streakFrom + p.streak) count = Math.max(1, count);
    else if (d === streakFrom + p.streak) count = 0;
    for (let i = 0; i < count; i++) commit(d, hour(), Math.floor(r() * 60));
  }
  const dayOfYear = (month: number, date: number) => (Date.UTC(y, month - 1, date) - start) / DAY;
  for (const m of p.moments) {
    if (m === 'newYear') commit(dayOfYear(1, 1), 12, 10);
    if (m === 'christmas') commit(dayOfYear(12, 25), 11, 5);
    if (m === 'newYearsEve') commit(dayOfYear(12, 31), 21, 40);
    // Late enough in UTC and early enough in Europe to fall between two and four at night there.
    if (m === 'perseids') commit(dayOfYear(8, 12), 1, 15);
    if (m === 'palindrome') commit(dayOfYear(3, 3), 12, 21);
    if (m === 'novel')
      commit(dayOfYear(4, 14), 16, 2, {
        message: `refactor: rewrite the ${pick(SUBJECTS)}\n\n${'The old version had grown by accretion and nobody could say which of its branches were still reachable. '.repeat(6)}`,
      });
    if (m === 'oneLine') commit(dayOfYear(6, 9), 10, 30, { kind: 'fix', lines: 1, message: 'fix: one missing comma' });
    if (m === 'twins') {
      commit(dayOfYear(2, 17), 15, 30, { second: 7 });
      commit(dayOfYear(2, 17), 15, 30, { second: 7 });
    }
  }
  commits.sort((a, b) => a.date.localeCompare(b.date));

  const peers = COLLEAGUES.filter((x) => !x.startsWith(`${login}-`))
    .map((x) => x.split('-')[0]!)
    .slice(0, p.peers);
  if (login !== 'demo-user' && p.peers) peers[peers.length - 1] = 'demo-user';
  const anyCommit = () => commits[Math.floor(r() * commits.length)]!;
  const pulls: PullEvent[] = Array.from({ length: p.pulls }, (_, i) => {
    const c = anyCommit();
    const first = Date.parse(c.date) + p.wait * (0.5 + r()) * 3_600_000;
    return {
      repo: c.repo,
      number: y * 1000 + i,
      createdAt: c.date,
      state: 'merged' as const,
      mergedAt: iso(Math.round((first + 3_600_000) / 1000) * 1000),
      additions: c.additions,
      deletions: c.deletions,
      reviewers: [...new Set([pick(peers), pick(peers)])],
      firstReviewAt: iso(Math.round(first / 1000) * 1000),
    };
  });
  const reviews: ReviewEvent[] = Array.from({ length: p.reviews }, (_, i) => {
    const c = anyCommit();
    return {
      repo: c.repo,
      pr: y * 1000 + 500 + i,
      date: c.date,
      state: r() < 0.6 ? 'APPROVED' : 'COMMENTED',
      author: pick(peers),
    };
  });
  const issues: IssueEvent[] = Array.from({ length: p.issues }, (_, i) => {
    const c = anyCommit();
    return {
      repo: c.repo,
      number: y * 1000 + 800 + i,
      createdAt: c.date,
      closedAt: iso(Date.parse(c.date) + Math.floor(r() * 9) * DAY + 3_600_000),
    };
  });
  const pipelines: PipelineEvent[] = Array.from({ length: p.pipelines }, (_, i) => {
    const c = anyCommit();
    const failed = i >= p.repaired && r() < 0.02;
    return {
      repo: c.repo,
      date: c.date,
      status: failed ? ('failed' as const) : ('success' as const),
      durationSec: 90 + Math.floor(r() * 300),
      fixed: i < p.repaired,
    };
  });
  return { commits, pulls, reviews, issues, pipelines, langsEstimated: false };
}

/** The invented team with everything up to the end of `lastYear`; whoever builds cuts it at the present. */
export function showcaseTeam(lastYear: number): ShowcasePerson[] {
  return MEMBERS.map((m, i) => {
    const events: PersonEvents = {
      commits: [],
      pulls: [],
      reviews: [],
      issues: [],
      pipelines: [],
      langsEstimated: false,
    };
    for (let y = SHOWCASE_FIRST_YEAR; y <= lastYear; y++) {
      const p = m.year(y);
      if (!p) continue;
      const own = eventsOf(1009 * (i + 1) + y, p, y, m.login);
      for (const k of ['commits', 'pulls', 'reviews', 'issues', 'pipelines'] as const)
        (events[k] as unknown[]).push(...own[k]);
    }
    return { id: m.id, name: m.name, login: m.login, events };
  });
}
