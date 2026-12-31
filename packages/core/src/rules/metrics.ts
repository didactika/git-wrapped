import { getPath } from '../shared/ext';
import { CodedError } from '../shared/messages';
import type { BuiltinMetricId, MetricDef } from './rules.types';

const c = (n: number | null | undefined) => (n === null || n === undefined ? null : n);
/** Percentage with one decimal; null without a whole to take it of. */
const share = (n: number | null | undefined, of: number | null | undefined) =>
  n === null || n === undefined || !of ? null : Math.round((n / of) * 1000) / 10;

export const METRICS: Record<BuiltinMetricId, MetricDef> = {
  commits: { id: 'commits', label: 'Commits', min: 0, max: 2000, get: (s) => s['volume.commits'] },
  streak: { id: 'streak', label: 'Longest streak (days)', min: 0, max: 45, get: (s) => s['streak.longest'] },
  nightPct: {
    id: 'nightPct',
    label: 'Commits between 21:00 and 05:00 (%)',
    min: 0,
    max: 60,
    get: (s) => s['rhythm.nightPct'],
  },
  dawnPct: {
    id: 'dawnPct',
    label: 'Commits between 05:00 and 08:00 (%)',
    min: 0,
    max: 40,
    get: (s) => s['rhythm.dawnPct'],
  },
  weekendPct: {
    id: 'weekendPct',
    label: 'Commits at weekends (%)',
    min: 0,
    max: 40,
    get: (s) => s['rhythm.weekendPct'],
  },
  prs: { id: 'prs', label: 'PR y MR fusionados', min: 0, max: 200, get: (s) => c(s['collab.prsMerged']) },
  reviews: { id: 'reviews', label: 'Revisiones hechas', min: 0, max: 400, get: (s) => c(s['collab.reviewsGiven']) },
  greenPct: {
    id: 'greenPct',
    label: 'Green pipelines (%)',
    min: 60,
    max: 100,
    get: (s) => c(s['delivery.successPct']),
  },
  langs: { id: 'langs', label: 'Lenguajes distintos', min: 1, max: 9, get: (s) => s['code.langCount'] },
  repos: { id: 'repos', label: 'Repositories with contributions', min: 1, max: 40, get: (s) => s['volume.repos'] },
  activeDays: { id: 'activeDays', label: 'Days with activity', min: 0, max: 300, get: (s) => s['volume.activeDays'] },
  avgLines: { id: 'avgLines', label: 'Average lines per commit', min: 0, max: 300, get: (s) => s['code.avgLines'] },
  deleteRatio: {
    id: 'deleteRatio',
    label: 'Share of deleted lines',
    min: 0,
    max: 1.5,
    get: (s) => s['code.deleteRatio'],
  },
  fixPct: { id: 'fixPct', label: 'Fix commits (%)', min: 0, max: 60, get: (s) => s['text.fixPct'] },
  reviewRatio: {
    id: 'reviewRatio',
    label: 'Reviews per PR of your own',
    min: 0,
    max: 5,
    get: (s) =>
      s['collab.reviewsGiven'] === null ? null : s['collab.reviewsGiven'] / Math.max(1, s['collab.prsOpened'] ?? 0),
  },
  burst: { id: 'burst', label: 'Commits concentrated in 20 days', min: 0.2, max: 1, get: (s) => s['burst.top20Share'] },
  network: {
    id: 'network',
    label: 'People you work with',
    min: 0,
    max: 10,
    get: (s) => (s['collab.network'] ? s['collab.network'].length : null),
  },
  firstReviewHours: {
    id: 'firstReviewHours',
    label: 'Hours to the first review',
    min: 0,
    max: 48,
    get: (s) => c(s['collab.avgFirstReviewHours']),
  },
  pipelinesFixed: {
    id: 'pipelinesFixed',
    label: 'Pipelines devueltos a verde',
    min: 0,
    max: 20,
    get: (s) => c(s['delivery.fixed']),
  },
  issuesClosed: {
    id: 'issuesClosed',
    label: 'Issues cerrados',
    min: 0,
    max: 100,
    get: (s) => c(s['collab.issuesClosed']),
  },
  additions: { id: 'additions', label: 'Lines added', min: 0, max: 100000, get: (s) => s['volume.additions'] },
  deletions: { id: 'deletions', label: 'Lines deleted', min: 0, max: 60000, get: (s) => s['volume.deletions'] },
  biggest: {
    id: 'biggest',
    label: 'Lines of the biggest commit',
    min: 0,
    max: 3000,
    get: (s) => (s['code.biggest'] ? s['code.biggest'].additions + s['code.biggest'].deletions : null),
  },
  maxRepoCommits: {
    id: 'maxRepoCommits',
    label: 'Commits in a single repository',
    min: 0,
    max: 600,
    get: (s) => s.trivia.maxRepoCommits,
  },
  monthsWith20: {
    id: 'monthsWith20',
    label: 'Months with 20 commits or more',
    min: 0,
    max: 12,
    get: (s) => s.trivia.monthsWith20,
  },
  conventionalPct: {
    id: 'conventionalPct',
    label: 'Conventional-format commits (%)',
    min: 0,
    max: 100,
    get: (s) => s['text.conventionalPct'],
  },
  wip: { id: 'wip', label: '“wip” commits', min: 0, max: 30, get: (s) => s['text.wip'] },
  maxMsgLen: {
    id: 'maxMsgLen',
    label: 'Longest commit message (characters)',
    min: 0,
    max: 800,
    get: (s) => s['text.maxLen'],
  },
  pipelines: { id: 'pipelines', label: 'Pipelines lanzados', min: 0, max: 200, get: (s) => c(s['delivery.pipelines']) },
  files: { id: 'files', label: 'Files changed', min: 0, max: 5000, get: (s) => c(s['volume.files']) },
  perDay: { id: 'perDay', label: 'Commits per day of the period', min: 0, max: 8, get: (s) => c(s['volume.perDay']) },
  busiestDay: {
    id: 'busiestDay',
    label: 'Commits on the busiest day',
    min: 0,
    max: 40,
    get: (s) => s['calendar.busiest']?.commits ?? (s['volume.commits'] === 0 ? 0 : null),
  },
  topLangPct: {
    id: 'topLangPct',
    label: 'Share of the main language (%)',
    min: 0,
    max: 100,
    get: (s) => c(s['code.languages']?.[0]?.pct),
  },
  featPct: {
    id: 'featPct',
    label: 'Feature commits (%)',
    min: 0,
    max: 80,
    get: (s) => share(s['text.types']?.feat, s['volume.commits']),
  },
  docsPct: {
    id: 'docsPct',
    label: 'Documentation commits (%)',
    min: 0,
    max: 40,
    get: (s) => share(s['text.types']?.docs, s['volume.commits']),
  },
  refactorPct: {
    id: 'refactorPct',
    label: 'Refactoring commits (%)',
    min: 0,
    max: 40,
    get: (s) => share(s['text.types']?.refactor, s['volume.commits']),
  },
  avgMsgLen: {
    id: 'avgMsgLen',
    label: 'Average commit subject (characters)',
    min: 0,
    max: 80,
    get: (s) => c(s['text.avgLen']),
  },
  prsOpened: { id: 'prsOpened', label: 'PRs and MRs opened', min: 0, max: 200, get: (s) => c(s['collab.prsOpened']) },
  mergedPct: {
    id: 'mergedPct',
    label: 'Own PRs that got merged (%)',
    min: 0,
    max: 100,
    get: (s) => share(s['collab.prsOpenedMerged'], s['collab.prsOpened']),
  },
  reviewsReceived: {
    id: 'reviewsReceived',
    label: 'Reviews received',
    min: 0,
    max: 400,
    get: (s) => c(s['collab.reviewsReceived']),
  },
  issuesOpened: {
    id: 'issuesOpened',
    label: 'Issues opened',
    min: 0,
    max: 100,
    get: (s) => c(s['collab.issuesOpened']),
  },
  recoveryHours: {
    id: 'recoveryHours',
    label: 'Hours to get a pipeline back to green',
    min: 0,
    max: 48,
    get: (s) => c(s['delivery.recovery']?.avgHours),
  },
  pipelineMinutes: {
    id: 'pipelineMinutes',
    label: 'Average pipeline duration (minutes)',
    min: 0,
    max: 60,
    get: (s) => {
      const v = s['delivery.avgDurationSec'];
      return typeof v === 'number' ? Math.round(v / 6) / 10 : null;
    },
  },
};

const EXT_METRICS = new Map<string, MetricDef>();

/** Built-in metric or one declared by a module; never an inherited property of the object. */
export function getMetric(id: string): MetricDef | undefined {
  return Object.hasOwn(METRICS, id) ? METRICS[id as BuiltinMetricId] : EXT_METRICS.get(id);
}

/** All known metrics: the built-in ones first and those of modules after them. */
export function allMetrics(): MetricDef[] {
  return [...Object.values(METRICS), ...EXT_METRICS.values()];
}

/**
 * Declares a metric that reads a number from the data of a module (`stats.ext[module]`, dotted path).
 * It cannot repeat the name of a built-in metric or of another module.
 */
export function registerExtMetric(def: {
  id: string;
  module: string;
  path: string;
  label: string;
  min: number;
  max: number;
}): void {
  if (!/^[a-z][a-zA-Z0-9]{0,30}$/.test(def.id)) throw new CodedError('metric.id', { id: def.id });
  if (getMetric(def.id)) throw new CodedError('metric.exists', { id: def.id });
  if (!(def.max > def.min)) throw new CodedError('metric.range', { id: def.id });
  const { module, path } = def;
  EXT_METRICS.set(def.id, {
    id: def.id,
    label: def.label,
    min: def.min,
    max: def.max,
    get: (s) => {
      const v = getPath(s.ext?.[module], path);
      return typeof v === 'number' && Number.isFinite(v) ? v : null;
    },
  });
}

/** Removes the metrics of modules (for tests and for loading again). */
export function clearExtMetrics(): void {
  EXT_METRICS.clear();
}
