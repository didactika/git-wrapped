import { describeCond, type ConditionText } from './conditions';
import { getPath } from './ext';
import type { Stats } from './stats';
import { CodedError } from './messages';

/**
 * Declarative rule engine for archetypes, modifiers and badges.
 * The rules are data (YAML or JSON), not code: the administration can create its own.
 */

export type BuiltinMetricId =
  | 'commits' | 'streak' | 'nightPct' | 'dawnPct' | 'weekendPct' | 'prs' | 'reviews' | 'greenPct' | 'langs'
  | 'repos' | 'activeDays' | 'avgLines' | 'deleteRatio' | 'fixPct' | 'reviewRatio' | 'burst' | 'network'
  | 'firstReviewHours' | 'pipelinesFixed' | 'issuesClosed' | 'additions' | 'deletions' | 'biggest'
  | 'maxRepoCommits' | 'monthsWith20' | 'conventionalPct' | 'wip' | 'maxMsgLen' | 'pipelines';

/** Identifier of a metric: the built-in ones (`BuiltinMetricId`) or those a module declares. */
export type MetricId = string;

export interface MetricDef { id: MetricId; label: string; min: number; max: number; get: (s: Stats) => number | null }

const c = (n: number | null | undefined) => (n === null || n === undefined ? null : n);

export const METRICS: Record<BuiltinMetricId, MetricDef> = {
  commits: { id: 'commits', label: 'Commits', min: 0, max: 2000, get: (s) => s['volume.commits'] },
  streak: { id: 'streak', label: 'Longest streak (days)', min: 0, max: 45, get: (s) => s['streak.longest'] },
  nightPct: { id: 'nightPct', label: 'Commits between 21:00 and 05:00 (%)', min: 0, max: 60, get: (s) => s['rhythm.nightPct'] },
  dawnPct: { id: 'dawnPct', label: 'Commits between 05:00 and 08:00 (%)', min: 0, max: 40, get: (s) => s['rhythm.dawnPct'] },
  weekendPct: { id: 'weekendPct', label: 'Commits at weekends (%)', min: 0, max: 40, get: (s) => s['rhythm.weekendPct'] },
  prs: { id: 'prs', label: 'PR y MR fusionados', min: 0, max: 200, get: (s) => c(s['collab.prsMerged']) },
  reviews: { id: 'reviews', label: 'Revisiones hechas', min: 0, max: 400, get: (s) => c(s['collab.reviewsGiven']) },
  greenPct: { id: 'greenPct', label: 'Green pipelines (%)', min: 60, max: 100, get: (s) => c(s['delivery.successPct']) },
  langs: { id: 'langs', label: 'Lenguajes distintos', min: 1, max: 9, get: (s) => s['code.langCount'] },
  repos: { id: 'repos', label: 'Repositories with contributions', min: 1, max: 40, get: (s) => s['volume.repos'] },
  activeDays: { id: 'activeDays', label: 'Days with activity', min: 0, max: 300, get: (s) => s['volume.activeDays'] },
  avgLines: { id: 'avgLines', label: 'Average lines per commit', min: 0, max: 300, get: (s) => s['code.avgLines'] },
  deleteRatio: { id: 'deleteRatio', label: 'Share of deleted lines', min: 0, max: 1.5, get: (s) => s['code.deleteRatio'] },
  fixPct: { id: 'fixPct', label: 'Fix commits (%)', min: 0, max: 60, get: (s) => s['text.fixPct'] },
  reviewRatio: { id: 'reviewRatio', label: 'Reviews per PR of your own', min: 0, max: 5, get: (s) => (s['collab.reviewsGiven'] === null ? null : s['collab.reviewsGiven'] / Math.max(1, s['collab.prsOpened'] ?? 0)) },
  burst: { id: 'burst', label: 'Commits concentrated in 20 days', min: 0.2, max: 1, get: (s) => s['burst.top20Share'] },
  network: { id: 'network', label: 'People you work with', min: 0, max: 10, get: (s) => (s['collab.network'] ? s['collab.network'].length : null) },
  firstReviewHours: { id: 'firstReviewHours', label: 'Hours to the first review', min: 0, max: 48, get: (s) => c(s['collab.avgFirstReviewHours']) },
  pipelinesFixed: { id: 'pipelinesFixed', label: 'Pipelines devueltos a verde', min: 0, max: 20, get: (s) => c(s['delivery.fixed']) },
  issuesClosed: { id: 'issuesClosed', label: 'Issues cerrados', min: 0, max: 100, get: (s) => c(s['collab.issuesClosed']) },
  additions: { id: 'additions', label: 'Lines added', min: 0, max: 100000, get: (s) => s['volume.additions'] },
  deletions: { id: 'deletions', label: 'Lines deleted', min: 0, max: 60000, get: (s) => s['volume.deletions'] },
  biggest: { id: 'biggest', label: 'Lines of the biggest commit', min: 0, max: 3000, get: (s) => (s['code.biggest'] ? s['code.biggest'].additions + s['code.biggest'].deletions : null) },
  maxRepoCommits: { id: 'maxRepoCommits', label: 'Commits in a single repository', min: 0, max: 600, get: (s) => s.trivia.maxRepoCommits },
  monthsWith20: { id: 'monthsWith20', label: 'Months with 20 commits or more', min: 0, max: 12, get: (s) => s.trivia.monthsWith20 },
  conventionalPct: { id: 'conventionalPct', label: 'Conventional-format commits (%)', min: 0, max: 100, get: (s) => s['text.conventionalPct'] },
  wip: { id: 'wip', label: '“wip” commits', min: 0, max: 30, get: (s) => s['text.wip'] },
  maxMsgLen: { id: 'maxMsgLen', label: 'Longest commit message (characters)', min: 0, max: 800, get: (s) => s['text.maxLen'] },
  pipelines: { id: 'pipelines', label: 'Pipelines lanzados', min: 0, max: 200, get: (s) => c(s['delivery.pipelines']) },
};

const EXT_METRICS = new Map<string, MetricDef>();

/** Built-in metric or one declared by a module; never an inherited property of the object. */
export function getMetric(id: string): MetricDef | undefined {
  return Object.hasOwn(METRICS, id) ? METRICS[id as BuiltinMetricId] : EXT_METRICS.get(id);
}

/** All known metrics: the built-in ones first and those of modules after them. */
export function allMetrics(): MetricDef[] { return [...Object.values(METRICS), ...EXT_METRICS.values()]; }

/**
 * Declares a metric that reads a number from the data of a module (`stats.ext[module]`, dotted path).
 * It cannot repeat the name of a built-in metric or of another module.
 */
export function registerExtMetric(def: { id: string; module: string; path: string; label: string; min: number; max: number }): void {
  if (!/^[a-z][a-zA-Z0-9]{0,30}$/.test(def.id)) throw new CodedError('metric.id', { id: def.id });
  if (getMetric(def.id)) throw new CodedError('metric.exists', { id: def.id });
  if (!(def.max > def.min)) throw new CodedError('metric.range', { id: def.id });
  const { module, path } = def;
  EXT_METRICS.set(def.id, { id: def.id, label: def.label, min: def.min, max: def.max, get: (s) => { const v = getPath(s.ext?.[module], path); return typeof v === 'number' && Number.isFinite(v) ? v : null; } });
}

/** Removes the metrics of modules (for tests and for loading again). */
export function clearExtMetrics(): void { EXT_METRICS.clear(); }

export type Cond =
  | { metric: MetricId; gte?: number; gt?: number; lte?: number; lt?: number; eq?: number }
  | { trivia: 'palindrome' | 'sunday' | 'newYear' | 'christmas' | 'newYearsEve' | 'perseids' | 'sameSecond' | 'oneLineFix' }
  | { all: Cond[] }
  | { any: Cond[] };

export type Rarity = 0 | 1 | 2 | 3;
export type Label = string | Record<string, string>;
export interface BadgeRule { id: string; icon: string; when: Cond; rarity: Rarity | 'auto'; secret?: boolean; name?: Label; description?: Label }
export interface ArchetypeRule { id: string; emblem: string; color: string; score: { metric: MetricId; weight: number; invert?: boolean }[]; rarity: Rarity; name?: Label; description?: Label }
export interface ModifierRule { id: string; when: Cond; name?: Label }
export interface RulePack { archetypes: ArchetypeRule[]; modifiers: ModifierRule[]; badges: BadgeRule[] }

/** Evaluates a condition. Returns null if some data are missing (the rule is ignored). */
export function evalCond(cond: Cond, s: Stats): boolean | null {
  if ('all' in cond) {
    let unknown = false;
    for (const x of cond.all) { const r = evalCond(x, s); if (r === null) unknown = true; else if (!r) return false; }
    return unknown ? null : true;
  }
  if ('any' in cond) {
    let unknown = false;
    for (const x of cond.any) { const r = evalCond(x, s); if (r === true) return true; if (r === null) unknown = true; }
    return unknown ? null : false;
  }
  if ('trivia' in cond) return !!s.trivia[cond.trivia];
  const v = getMetric(cond.metric)?.get(s);
  if (v === null || v === undefined) return null;
  if (cond.gte !== undefined && !(v >= cond.gte)) return false;
  if (cond.gt !== undefined && !(v > cond.gt)) return false;
  if (cond.lte !== undefined && !(v <= cond.lte)) return false;
  if (cond.lt !== undefined && !(v < cond.lt)) return false;
  if (cond.eq !== undefined && v !== cond.eq) return false;
  return true;
}

const norm = (v: number, m: MetricDef) => Math.max(0, Math.min(1, (v - m.min) / (m.max - m.min)));

/** Affinity of a person with an archetype, from 0 to 1. Null if no data apply. */
export function archetypeScore(rule: ArchetypeRule, s: Stats): number | null {
  let total = 0; let weights = 0; let known = 0;
  for (const part of rule.score) {
    const m = getMetric(part.metric);
    const v = m?.get(s);
    if (v === null || v === undefined || !m) continue;
    known++;
    const n = norm(v, m);
    total += part.weight * (part.invert ? 1 - n : n);
    weights += part.weight;
  }
  return known && weights ? total / weights : null;
}

export interface ProfileResult {
  archetype: { id: string; score: number; second: string | null; emblem?: string; color?: string } | null;
  modifier: string | null;
  badges: { id: string; icon: string; rarity: Rarity }[];
  /** Names and descriptions of your own rules, for the web to show without translations. */
  custom: Record<string, { name?: Label; description?: Label }>;
  /** Badges almost earned (for the collection screen), from the closest to the furthest. */
  near: string[];
  /** Progress (0..1, never reaching 1) of each badge in `near`, to show it without computing it again. */
  nearProgress: Record<string, number>;
  /** The badges not earned, in the order of the pack. Absent in a Wrapped built before it was kept. */
  locked?: LockedBadge[];
}

/** A badge that was not earned, with what it takes to earn it. A secret one says only that it is secret. */
export interface LockedBadge {
  id: string;
  icon: string;
  rarity: Rarity;
  secret?: true;
  /** The condition in words. */
  condition?: ConditionText;
  /** Each number of the condition, in the order of its words: the value reached and the target. Calendar events have none. */
  progress?: CondPart[];
}

/** Minimum progress (over the threshold of the condition) for a badge to count as almost earned. */
export const NEAR_MIN_RATIO = 0.6;
/** Maximum number of almost-earned badges returned. */
export const NEAR_MAX = 3;

export interface CondPart { id: MetricId; value: number; target: number; op: 'gte' | 'gt' | 'lte' | 'lt' | 'eq'; met: boolean }
export interface CondRatio { ratio: number; parts: CondPart[]; known: boolean }

/**
 * Progress towards a condition (0..1). Minimum in `all` (the most demanding part rules), maximum in `any`.
 * A condition not met never reaches 1. Calendar ones (trivia) have no progress.
 */
export function condProgress(c: Cond, s: Stats): CondRatio {
  if ('all' in c) { const rs = c.all.map((k) => condProgress(k, s)); return { ratio: Math.min(...rs.map((r) => r.ratio)), parts: rs.flatMap((r) => r.parts), known: rs.every((r) => r.known) }; }
  if ('any' in c) { const rs = c.any.map((k) => condProgress(k, s)); return { ratio: Math.max(...rs.map((r) => r.ratio)), parts: rs.flatMap((r) => r.parts), known: rs.some((r) => r.known) }; }
  if ('trivia' in c) return { ratio: s.trivia[c.trivia] ? 1 : 0, parts: [], known: false };
  const v = getMetric(c.metric)?.get(s);
  if (v === null || v === undefined) return { ratio: 0, parts: [], known: false };
  const op = (['gte', 'gt', 'lte', 'lt', 'eq'] as const).find((k) => c[k] !== undefined) ?? 'gte';
  const target = c[op] as number; const met = evalCond(c, s) === true;
  const ratio = met ? 1 : op === 'gte' || op === 'gt' ? (target > 0 ? Math.max(0, v / target) : 0) : op === 'eq' ? 0 : v > 0 ? Math.max(0, target / v) : 0;
  return { ratio: met ? 1 : Math.min(0.99, ratio), parts: [{ id: c.metric, value: v, target, op, met }], known: true };
}

/** Two decimals, rounded towards the side that keeps an unmet target unmet: 94.996 never reads as 95. */
const shown = (p: CondPart): CondPart => {
  if (p.met) return { ...p, value: Math.round(p.value * 100) / 100 };
  const round = p.op === 'lt' || p.op === 'lte' ? Math.ceil : Math.floor;
  return { ...p, value: round(Math.round(p.value * 1e8) / 1e6) / 100 };
};

function lockedBadge(b: BadgeRule, s: Stats): LockedBadge {
  const badge: LockedBadge = { id: b.id, icon: b.icon, rarity: b.rarity === 'auto' ? 1 : b.rarity };
  if (b.secret) return { ...badge, secret: true };
  const progress = condProgress(b.when, s).parts.map(shown);
  return { ...badge, condition: { es: describeCond(b.when, 'es'), en: describeCond(b.when, 'en') }, ...(progress.length ? { progress } : {}) };
}

export function evaluateProfile(s: Stats, pack: RulePack): ProfileResult {
  const scored = pack.archetypes
    .map((a) => ({ a, v: archetypeScore(a, s) }))
    .filter((x): x is { a: ArchetypeRule; v: number } => x.v !== null && s['volume.commits'] > 0)
    .sort((x, y) => y.v - x.v);
  const custom: ProfileResult['custom'] = {};
  const note = (r: { id: string; name?: Label; description?: Label }) => { if (r.name || r.description) custom[r.id] = { name: r.name, description: r.description }; };
  const archetype = scored[0] ? { id: scored[0].a.id, score: Math.round(scored[0].v * 100) / 100, second: scored[1]?.a.id ?? null, emblem: scored[0].a.emblem, color: scored[0].a.color } : null;
  if (scored[0]) note(scored[0].a);
  let modifier: string | null = null;
  for (const m of pack.modifiers) { if (evalCond(m.when, s) === true) { modifier = m.id; note(m); break; } }
  const badges: ProfileResult['badges'] = [];
  const close: { id: string; ratio: number }[] = [];
  const locked: LockedBadge[] = [];
  for (const b of pack.badges) {
    const r = evalCond(b.when, s);
    if (r === true) { badges.push({ id: b.id, icon: b.icon, rarity: b.rarity === 'auto' ? 1 : b.rarity }); note(b); }
    // Without the data of the condition (null) nothing can be said about the badge: it is left out.
    else if (r === false) {
      locked.push(lockedBadge(b, s));
      if (b.secret) continue;
      note(b);
      // Almost earned: it has measurable progress (it is not a calendar one) and has already covered much of the threshold.
      const p = condProgress(b.when, s);
      if (p.known && p.parts.length && p.ratio >= NEAR_MIN_RATIO) close.push({ id: b.id, ratio: p.ratio });
    }
  }
  close.sort((a, b) => b.ratio - a.ratio);
  const top = close.slice(0, NEAR_MAX);
  const nearProgress: Record<string, number> = {};
  for (const e of top) nearProgress[e.id] = Math.min(0.99, Math.round(e.ratio * 100) / 100);
  return { archetype, modifier, badges, near: top.map((e) => e.id), nearProgress, custom, locked };
}

/** Automatic rarity from how many people of the population earn the badge. */
export function autoRarity(winners: number, population: number): Rarity {
  if (!population) return 1;
  const p = winners / population;
  return p < 0.1 ? 3 : p < 0.25 ? 2 : p < 0.5 ? 1 : 0;
}

const A = (id: string, emblem: string, color: string, rarity: Rarity, score: ArchetypeRule['score']): ArchetypeRule => ({ id, emblem, color, rarity, score });

export const DEFAULT_PACK: RulePack = {
  archetypes: [
    A('scalpel', 'scalpel', 'pink', 0, [{ metric: 'avgLines', weight: 0.6, invert: true }, { metric: 'fixPct', weight: 0.4 }]),
    A('cartographer', 'compass', 'cyan', 0, [{ metric: 'repos', weight: 1 }]),
    A('cathedral', 'cathedral', 'lemon', 1, [{ metric: 'avgLines', weight: 0.6 }, { metric: 'biggest', weight: 0.4 }]),
    A('gardener', 'garden', 'mint', 0, [{ metric: 'deleteRatio', weight: 0.8 }, { metric: 'fixPct', weight: 0.2 }]),
    A('lighthouse', 'lighthouse', 'blue', 0, [{ metric: 'reviewRatio', weight: 1 }]),
    A('firefighter', 'fire', 'orange', 1, [{ metric: 'pipelinesFixed', weight: 1 }]),
    A('alchemist', 'flask', 'violet', 2, [{ metric: 'issuesClosed', weight: 1 }]),
    A('clockmaker', 'clock', 'blue', 0, [{ metric: 'activeDays', weight: 0.6 }, { metric: 'weekendPct', weight: 0.4, invert: true }]),
    A('storm', 'storm', 'violet', 1, [{ metric: 'burst', weight: 1 }]),
    A('bridge', 'bridge', 'mint', 1, [{ metric: 'network', weight: 0.6 }, { metric: 'repos', weight: 0.4 }]),
  ],
  modifiers: [
    { id: 'night', when: { metric: 'nightPct', gte: 30 } },
    { id: 'dawn', when: { metric: 'dawnPct', gte: 25 } },
    { id: 'steady', when: { all: [{ metric: 'streak', gte: 14 }, { metric: 'activeDays', gte: 220 }] } },
    { id: 'bursty', when: { metric: 'burst', gte: 0.5 } },
    { id: 'lightning', when: { metric: 'firstReviewHours', lt: 4 } },
    { id: 'polyglot', when: { metric: 'langs', gte: 5 } },
  ],
  badges: [
    { id: 'palindrome', icon: 'arrows', rarity: 0, when: { trivia: 'palindrome' } },
    { id: 'sunday', icon: 'sun', rarity: 0, when: { trivia: 'sunday' } },
    { id: 'newyear', icon: 'spark', rarity: 0, when: { trivia: 'newYear' } },
    { id: 'zero-to-hundred', icon: 'one', rarity: 0, when: { metric: 'maxRepoCommits', gte: 100 } },
    { id: 'novel', icon: 'book', rarity: 0, when: { metric: 'maxMsgLen', gte: 500 } },
    { id: 'no-wip', icon: 'check', rarity: 0, when: { all: [{ metric: 'wip', eq: 0 }, { metric: 'commits', gte: 20 }] } },
    { id: 'tidy', icon: 'tag', rarity: 0, when: { all: [{ metric: 'conventionalPct', gte: 100 }, { metric: 'commits', gte: 20 }] } },
    { id: 'one-line', icon: 'one', rarity: 1, when: { trivia: 'oneLineFix' } },
    { id: 'green-guardian', icon: 'check', rarity: 1, when: { all: [{ metric: 'greenPct', gte: 95 }, { metric: 'pipelines', gte: 50 }] } },
    { id: 'clean-pen', icon: 'eraser', rarity: 1, when: { metric: 'deletions', gte: 10000 } },
    { id: 'lightning-review', icon: 'bolt', rarity: 1, when: { metric: 'firstReviewHours', lt: 4 } },
    { id: 'fire-streak', icon: 'flame', rarity: 2, when: { metric: 'streak', gte: 30 } },
    { id: 'thousand-nights', icon: 'star', rarity: 2, when: { metric: 'commits', gte: 1001 } },
    { id: 'twelve-months', icon: 'cal', rarity: 2, when: { metric: 'monthsWith20', gte: 12 } },
    { id: 'new-years-eve', icon: 'spark', rarity: 2, secret: true, when: { trivia: 'newYearsEve' } },
    { id: 'santa', icon: 'gift', rarity: 1, secret: true, when: { trivia: 'christmas' } },
    { id: 'echo', icon: 'drops', rarity: 2, secret: true, when: { trivia: 'sameSecond' } },
    { id: 'shooting-star', icon: 'star', rarity: 2, secret: true, when: { trivia: 'perseids' } },
  ],
};

/** Joins your own rules with the built-in ones (or replaces them with replace_defaults). */
export function mergeRulePack(base: RulePack, custom: Partial<RulePack> & { replace_defaults?: boolean }): RulePack {
  if (custom.replace_defaults) return { archetypes: custom.archetypes ?? [], modifiers: custom.modifiers ?? [], badges: custom.badges ?? [] };
  const byId = <T extends { id: string }>(a: T[], b: T[] = []) => [...a.filter((x) => !b.some((y) => y.id === x.id)), ...b];
  return { archetypes: byId(base.archetypes, custom.archetypes), modifiers: byId(base.modifiers, custom.modifiers), badges: byId(base.badges, custom.badges) };
}