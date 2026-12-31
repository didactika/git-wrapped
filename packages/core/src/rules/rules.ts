import { isBadgeShape, isRuleColor, WEEKDAYS, type BadgeShape, type RuleColor, type Weekday } from './choices';
import { byHandText, type ConditionText } from './condition-text';
import { isImageUri } from './images';
import { getPath } from '../shared/ext';
import type { Stats } from '../stats/stats';
import { CodedError } from '../shared/messages';

/**
 * Declarative rule engine for archetypes, modifiers and badges.
 * The rules are data (YAML or JSON), not code: the administration can create its own.
 */

export type BuiltinMetricId =
  | 'commits' | 'streak' | 'nightPct' | 'dawnPct' | 'weekendPct' | 'prs' | 'reviews' | 'greenPct' | 'langs'
  | 'repos' | 'activeDays' | 'avgLines' | 'deleteRatio' | 'fixPct' | 'reviewRatio' | 'burst' | 'network'
  | 'firstReviewHours' | 'pipelinesFixed' | 'issuesClosed' | 'additions' | 'deletions' | 'biggest'
  | 'maxRepoCommits' | 'monthsWith20' | 'conventionalPct' | 'wip' | 'maxMsgLen' | 'pipelines'
  | 'files' | 'perDay' | 'busiestDay' | 'topLangPct' | 'featPct' | 'docsPct' | 'refactorPct' | 'avgMsgLen'
  | 'prsOpened' | 'mergedPct' | 'reviewsReceived' | 'issuesOpened' | 'recoveryHours' | 'pipelineMinutes';

/** Identifier of a metric: the built-in ones (`BuiltinMetricId`) or those a module declares. */
export type MetricId = string;

export interface MetricDef { id: MetricId; label: string; min: number; max: number; get: (s: Stats) => number | null }

const c = (n: number | null | undefined) => (n === null || n === undefined ? null : n);
/** Percentage with one decimal; null without a whole to take it of. */
const share = (n: number | null | undefined, of: number | null | undefined) => (n === null || n === undefined || !of ? null : Math.round((n / of) * 1000) / 10);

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
  files: { id: 'files', label: 'Files changed', min: 0, max: 5000, get: (s) => c(s['volume.files']) },
  perDay: { id: 'perDay', label: 'Commits per day of the period', min: 0, max: 8, get: (s) => c(s['volume.perDay']) },
  busiestDay: { id: 'busiestDay', label: 'Commits on the busiest day', min: 0, max: 40, get: (s) => (s['calendar.busiest']?.commits ?? (s['volume.commits'] === 0 ? 0 : null)) },
  topLangPct: { id: 'topLangPct', label: 'Share of the main language (%)', min: 0, max: 100, get: (s) => c(s['code.languages']?.[0]?.pct) },
  featPct: { id: 'featPct', label: 'Feature commits (%)', min: 0, max: 80, get: (s) => share(s['text.types']?.feat, s['volume.commits']) },
  docsPct: { id: 'docsPct', label: 'Documentation commits (%)', min: 0, max: 40, get: (s) => share(s['text.types']?.docs, s['volume.commits']) },
  refactorPct: { id: 'refactorPct', label: 'Refactoring commits (%)', min: 0, max: 40, get: (s) => share(s['text.types']?.refactor, s['volume.commits']) },
  avgMsgLen: { id: 'avgMsgLen', label: 'Average commit subject (characters)', min: 0, max: 80, get: (s) => c(s['text.avgLen']) },
  prsOpened: { id: 'prsOpened', label: 'PRs and MRs opened', min: 0, max: 200, get: (s) => c(s['collab.prsOpened']) },
  mergedPct: { id: 'mergedPct', label: 'Own PRs that got merged (%)', min: 0, max: 100, get: (s) => share(s['collab.prsOpenedMerged'], s['collab.prsOpened']) },
  reviewsReceived: { id: 'reviewsReceived', label: 'Reviews received', min: 0, max: 400, get: (s) => c(s['collab.reviewsReceived']) },
  issuesOpened: { id: 'issuesOpened', label: 'Issues opened', min: 0, max: 100, get: (s) => c(s['collab.issuesOpened']) },
  recoveryHours: { id: 'recoveryHours', label: 'Hours to get a pipeline back to green', min: 0, max: 48, get: (s) => c(s['delivery.recovery']?.avgHours) },
  pipelineMinutes: { id: 'pipelineMinutes', label: 'Average pipeline duration (minutes)', min: 0, max: 60, get: (s) => { const v = s['delivery.avgDurationSec']; return typeof v === 'number' ? Math.round(v / 6) / 10 : null; } },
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

export const TRIVIA_IDS = ['palindrome', 'sunday', 'newYear', 'christmas', 'newYearsEve', 'perseids', 'sameSecond', 'oneLineFix'] as const;
export type TriviaId = (typeof TRIVIA_IDS)[number];

export type Cond =
  | { metric: MetricId; gte?: number; gt?: number; lte?: number; lt?: number; eq?: number; /** Both ends included. */ between?: [number, number] }
  | { trivia: TriviaId }
  /** A commit on that day of the calendar, “MM-DD”. */
  | { date: string }
  /** A commit on that day of the week. */
  | { weekday: Weekday }
  /** A commit from the first hour up to, not including, the second one; the range may cross midnight. */
  | { hours: [number, number] }
  | { not: Cond }
  | { all: Cond[] }
  | { any: Cond[] };

export type Rarity = 0 | 1 | 2 | 3;
export type Label = string | Record<string, string>;
/** The years a rule counts in: a list, or from one to another (either end may be left open). */
export type Years = number[] | { from?: number; to?: number };
export interface BadgeRule {
  id: string; icon: string; rarity: Rarity | 'auto'; secret?: boolean; name?: Label; description?: Label;
  /** May be left out in a badge that is only granted by hand (`people`). */
  when?: Cond;
  /** Ids of the people the badge is granted to whatever their figures. Who they are is never published to anyone else. */
  people?: string[];
  years?: Years;
  shape?: BadgeShape;
  color?: RuleColor | 'auto';
  /** Id in the `images` of the rules file; it takes the place of the icon. */
  image?: string;
}
export interface ArchetypeRule {
  id: string; emblem: string; color: string; score: { metric: MetricId; weight: number; invert?: boolean }[]; rarity: Rarity; name?: Label; description?: Label;
  /** The minimum to be eligible for it. */
  when?: Cond;
  years?: Years;
  /** Id in the `images` of the rules file; it takes the place of the figure. */
  image?: string;
}
export interface ModifierRule { id: string; when: Cond; name?: Label; years?: Years }
export interface RulePack { archetypes: ArchetypeRule[]; modifiers: ModifierRule[]; badges: BadgeRule[]; /** Own images, id → data URI. */ images?: Record<string, string> }

/** The hours of a range [from, to) of a day, crossing midnight if it goes backwards. */
const hoursOf = ([from, to]: [number, number]): number[] => Array.from({ length: 24 }, (_, h) => h).filter((h) => (from <= to ? h >= from && h < to : h >= from || h < to));

/** Whether there was a commit at a moment of the calendar; null without the data for it. */
function calendarCond(cond: Cond, s: Stats): boolean | null {
  if ('date' in cond) { const days = s['calendar.days']; return days ? Object.keys(days).some((d) => d.slice(5) === cond.date) : null; }
  if ('weekday' in cond) { const w = s['rhythm.weekdays']; const i = WEEKDAYS.indexOf(cond.weekday); return w && i >= 0 ? (w[i] ?? 0) > 0 : null; }
  if ('hours' in cond) { const h = s['rhythm.hours']; return h && Array.isArray(cond.hours) ? hoursOf(cond.hours).some((i) => (h[i] ?? 0) > 0) : null; }
  return null;
}

/** The metrics a condition names, however deep. */
export function condMetrics(cond: Cond | undefined): MetricId[] {
  if (!cond || typeof cond !== 'object') return [];
  if ('all' in cond) return cond.all.flatMap(condMetrics);
  if ('any' in cond) return cond.any.flatMap(condMetrics);
  if ('not' in cond) return condMetrics(cond.not);
  return 'metric' in cond ? [cond.metric] : [];
}

/** Evaluates a condition. Returns null if some data are missing (the rule is ignored). */
export function evalCond(cond: Cond, s: Stats): boolean | null {
  if (!cond || typeof cond !== 'object') return null;
  if ('all' in cond) {
    if (!Array.isArray(cond.all)) return null;
    let unknown = false;
    for (const x of cond.all) { const r = evalCond(x, s); if (r === null) unknown = true; else if (!r) return false; }
    return unknown ? null : true;
  }
  if ('any' in cond) {
    if (!Array.isArray(cond.any)) return null;
    let unknown = false;
    for (const x of cond.any) { const r = evalCond(x, s); if (r === true) return true; if (r === null) unknown = true; }
    return unknown ? null : false;
  }
  if ('not' in cond) { const r = evalCond(cond.not, s); return r === null ? null : !r; }
  if ('trivia' in cond) return !!s.trivia[cond.trivia];
  if (!('metric' in cond)) return calendarCond(cond, s);
  const v = getMetric(cond.metric)?.get(s);
  if (v === null || v === undefined) return null;
  if (cond.gte !== undefined && !(v >= cond.gte)) return false;
  if (cond.gt !== undefined && !(v > cond.gt)) return false;
  if (cond.lte !== undefined && !(v <= cond.lte)) return false;
  if (cond.lt !== undefined && !(v < cond.lt)) return false;
  if (cond.eq !== undefined && v !== cond.eq) return false;
  if (cond.between !== undefined && !(v >= cond.between[0] && v <= cond.between[1])) return false;
  return true;
}

/** Whether a rule counts in a year. Without a year (a preview) every rule counts. */
export function inYears(years: Years | undefined, year: number | undefined): boolean {
  if (!years || year === undefined) return true;
  if (Array.isArray(years)) return years.includes(year);
  return !(years.from !== undefined && year < years.from) && !(years.to !== undefined && year > years.to);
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

/** What a rule chose about how it looks. Each part is absent when the design decides. */
export interface Look { shape?: BadgeShape; color?: RuleColor; /** Id in `ProfileResult.images`. */ image?: string }
export type EarnedBadge = { id: string; icon: string; rarity: Rarity } & Look;

export interface ProfileResult {
  archetype: { id: string; score: number; second: string | null; emblem?: string; color?: string; image?: string } | null;
  modifier: string | null;
  badges: EarnedBadge[];
  /** Names and descriptions of your own rules, for the web to show without translations. */
  custom: Record<string, { name?: Label; description?: Label }>;
  /** Badges almost earned (for the collection screen), from the closest to the furthest. */
  near: string[];
  /** Progress (0..1, never reaching 1) of each badge in `near`, to show it without computing it again. */
  nearProgress: Record<string, number>;
  /** The badges not earned, in the order of the pack. Absent in a Wrapped built before it was kept. */
  locked?: LockedBadge[];
  /** The own images this person's screens use, id → data URI. Absent when there are none. */
  images?: Record<string, string>;
}

/** A badge that was not earned, with what it takes to earn it. A secret one says only that it is secret. */
export type LockedBadge = {
  id: string;
  icon: string;
  rarity: Rarity;
  secret?: true;
  /** The condition in words. */
  condition?: ConditionText;
  /** Each number of the condition, in the order of its words: the value reached and the target. Calendar events have none. */
  progress?: CondPart[];
} & Look;

/** Minimum progress (over the threshold of the condition) for a badge to count as almost earned. */
export const NEAR_MIN_RATIO = 0.6;
/** Maximum number of almost-earned badges returned. */
export const NEAR_MAX = 3;

export interface CondPart { id: MetricId; value: number; target: number; op: 'gte' | 'gt' | 'lte' | 'lt' | 'eq' | 'between'; /** The upper end of `between`. */ targetMax?: number; met: boolean }
export interface CondRatio { ratio: number; parts: CondPart[]; known: boolean }

/** How far one number is from its target, from 0 to 1. */
export function partRatio(p: CondPart): number {
  if (p.met) return 1;
  const ratio = p.op === 'gte' || p.op === 'gt' ? (p.target > 0 ? p.value / p.target : 0)
    : p.op === 'eq' ? 0
    : p.op === 'between' ? (p.value < p.target ? (p.target > 0 ? p.value / p.target : 0) : p.value > 0 ? (p.targetMax ?? p.target) / p.value : 0)
    : p.value > 0 ? p.target / p.value : 0;
  return Math.max(0, Math.min(0.99, ratio));
}

/**
 * Progress towards a condition (0..1). Minimum in `all` (the most demanding part rules), maximum in `any`.
 * A condition not met never reaches 1. Calendar ones and negations have no progress.
 */
export function condProgress(c: Cond, s: Stats): CondRatio {
  const none: CondRatio = { ratio: 0, parts: [], known: false };
  if (!c || typeof c !== 'object') return none;
  if ('all' in c || 'any' in c) {
    const all = 'all' in c; const list = all ? c.all : (c as { any: Cond[] }).any;
    if (!Array.isArray(list) || !list.length) return none;
    const rs = list.map((k) => condProgress(k, s));
    return { ratio: (all ? Math.min : Math.max)(...rs.map((r) => r.ratio)), parts: rs.flatMap((r) => r.parts), known: all ? rs.every((r) => r.known) : rs.some((r) => r.known) };
  }
  if (!('metric' in c)) return { ratio: evalCond(c, s) === true ? 1 : 0, parts: [], known: false };
  const v = getMetric(c.metric)?.get(s);
  if (v === null || v === undefined) return none;
  const op = c.between !== undefined ? 'between' : (['gte', 'gt', 'lte', 'lt', 'eq'] as const).find((k) => c[k] !== undefined) ?? 'gte';
  const bounds = op === 'between' ? { target: c.between![0], targetMax: c.between![1] } : { target: c[op] as number };
  const part: CondPart = { id: c.metric, value: v, ...bounds, op, met: evalCond(c, s) === true };
  return { ratio: partRatio(part), parts: [part], known: true };
}

/** Two decimals, rounded towards the side that keeps an unmet target unmet: 94.996 never reads as 95. */
const shown = (p: CondPart): CondPart => {
  if (p.met) return { ...p, value: Math.round(p.value * 100) / 100 };
  const down = p.op === 'lt' || p.op === 'lte' || (p.op === 'between' && p.value > p.target);
  return { ...p, value: (down ? Math.ceil : Math.floor)(Math.round(p.value * 1e8) / 1e6) / 100 };
};

const lookOf = (b: { shape?: unknown; color?: unknown; image?: unknown }, pack: RulePack): Look => ({
  ...(isBadgeShape(b.shape) ? { shape: b.shape } : {}),
  ...(isRuleColor(b.color) ? { color: b.color } : {}),
  ...(imageOf(b.image, pack) ? { image: b.image as string } : {}),
});
/** The image a rule names, if the pack has it and it is an image. */
const imageOf = (id: unknown, pack: RulePack): string | undefined => {
  const uri = typeof id === 'string' && pack.images && Object.hasOwn(pack.images, id) ? pack.images[id] : undefined;
  return isImageUri(uri) ? uri : undefined;
};

const rarityOf = (b: BadgeRule): Rarity => (b.rarity === 'auto' ? 1 : b.rarity);

function lockedBadge(b: BadgeRule, s: Stats, pack: RulePack): LockedBadge {
  const badge: LockedBadge = { id: b.id, icon: b.icon ?? 'star', rarity: rarityOf(b) };
  // A secret one keeps to itself even what it looks like.
  if (b.secret) return { ...badge, secret: true };
  const progress = b.when ? condProgress(b.when, s).parts.map(shown) : [];
  return { ...badge, ...lookOf(b, pack), condition: byHandText(b.when, !!b.people), ...(progress.length ? { progress } : {}) };
}

/** Who is being evaluated: what rules limited to some years or people need. */
export interface ProfileContext { year?: number; personId?: string }

export function evaluateProfile(s: Stats, pack: RulePack, ctx: ProfileContext = {}): ProfileResult {
  const running = <T extends { years?: Years }>(list: T[]) => list.filter((r) => inYears(r.years, ctx.year));
  // Those whose minimum is met, and those without one. If that leaves nobody, the minimums are set aside.
  const archetypes = running(pack.archetypes);
  const eligible = archetypes.filter((a) => !a.when || evalCond(a.when, s) === true);
  const scored = (eligible.length ? eligible : archetypes.length ? archetypes : pack.archetypes)
    .map((a) => ({ a, v: archetypeScore(a, s) }))
    .filter((x): x is { a: ArchetypeRule; v: number } => x.v !== null && s['volume.commits'] > 0)
    .sort((x, y) => y.v - x.v);
  const custom: ProfileResult['custom'] = {};
  const note = (r: { id: string; name?: Label; description?: Label }) => { if (r.name || r.description) custom[r.id] = { name: r.name, description: r.description }; };
  const images: Record<string, string> = {};
  const use = (id: string | undefined) => { const uri = imageOf(id, pack); if (uri) images[id as string] = uri; };
  const best = scored[0]?.a;
  const picture = best && imageOf(best.image, pack) ? best.image : undefined;
  const archetype = best ? { id: best.id, score: Math.round(scored[0]!.v * 100) / 100, second: scored[1]?.a.id ?? null, emblem: best.emblem, color: best.color, ...(picture ? { image: picture } : {}) } : null;
  if (best) { note(best); use(picture); }
  let modifier: string | null = null;
  for (const m of running(pack.modifiers)) { if (evalCond(m.when, s) === true) { modifier = m.id; note(m); break; } }
  const badges: ProfileResult['badges'] = [];
  const close: { id: string; ratio: number }[] = [];
  const locked: LockedBadge[] = [];
  for (const b of running(pack.badges)) {
    const byHand = Array.isArray(b.people);
    const granted = byHand && ctx.personId !== undefined && b.people!.includes(ctx.personId);
    // Without the data of the condition (null) nothing can be said about the badge: it is left out, unless a hand grants it.
    const r = granted ? true : b.when ? evalCond(b.when, s) : byHand ? false : null;
    if (r === true) { const look = lookOf(b, pack); badges.push({ id: b.id, icon: b.icon ?? 'star', rarity: rarityOf(b), ...look }); note(b); use(look.image); }
    else if (r === false) {
      const l = lockedBadge(b, s, pack);
      locked.push(l);
      if (b.secret) continue;
      note(b); use(l.image);
      // Almost earned: it has measurable progress (it is not a calendar one) and has already covered much of the threshold.
      const p = b.when ? condProgress(b.when, s) : null;
      if (p && p.known && p.parts.length && p.ratio >= NEAR_MIN_RATIO) close.push({ id: b.id, ratio: p.ratio });
    }
  }
  close.sort((a, b) => b.ratio - a.ratio);
  const top = close.slice(0, NEAR_MAX);
  const nearProgress: Record<string, number> = {};
  for (const e of top) nearProgress[e.id] = Math.min(0.99, Math.round(e.ratio * 100) / 100);
  return { archetype, modifier, badges, near: top.map((e) => e.id), nearProgress, custom, locked, ...(Object.keys(images).length ? { images } : {}) };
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
  const images = base.images || custom.images ? { images: { ...base.images, ...custom.images } } : {};
  if (custom.replace_defaults) return { archetypes: custom.archetypes ?? [], modifiers: custom.modifiers ?? [], badges: custom.badges ?? [], ...images };
  const byId = <T extends { id: string }>(a: T[], b: T[] = []) => [...a.filter((x) => !b.some((y) => y.id === x.id)), ...b];
  return { archetypes: byId(base.archetypes, custom.archetypes), modifiers: byId(base.modifiers, custom.modifiers), badges: byId(base.badges, custom.badges), ...images };
}