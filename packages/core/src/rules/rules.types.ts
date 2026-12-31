import type { BadgeShape, RuleColor, Weekday } from './choices';
import type { ConditionText } from './condition-langs';
import type { Stats } from '../stats/stats.types';
import type { TriviaId } from './trivia';

/**
 * Declarative rule engine for archetypes, modifiers and badges.
 * The rules are data (YAML or JSON), not code: the administration can create its own.
 */

export type BuiltinMetricId =
  | 'commits'
  | 'streak'
  | 'nightPct'
  | 'dawnPct'
  | 'weekendPct'
  | 'prs'
  | 'reviews'
  | 'greenPct'
  | 'langs'
  | 'repos'
  | 'activeDays'
  | 'avgLines'
  | 'deleteRatio'
  | 'fixPct'
  | 'reviewRatio'
  | 'burst'
  | 'network'
  | 'firstReviewHours'
  | 'pipelinesFixed'
  | 'issuesClosed'
  | 'additions'
  | 'deletions'
  | 'biggest'
  | 'maxRepoCommits'
  | 'monthsWith20'
  | 'conventionalPct'
  | 'wip'
  | 'maxMsgLen'
  | 'pipelines'
  | 'files'
  | 'perDay'
  | 'busiestDay'
  | 'topLangPct'
  | 'featPct'
  | 'docsPct'
  | 'refactorPct'
  | 'avgMsgLen'
  | 'prsOpened'
  | 'mergedPct'
  | 'reviewsReceived'
  | 'issuesOpened'
  | 'recoveryHours'
  | 'pipelineMinutes';

/** Identifier of a metric: the built-in ones (`BuiltinMetricId`) or those a module declares. */
export type MetricId = string;

export interface MetricDef {
  id: MetricId;
  label: string;
  min: number;
  max: number;
  get: (s: Stats) => number | null;
}

export type Cond =
  | {
      metric: MetricId;
      gte?: number;
      gt?: number;
      lte?: number;
      lt?: number;
      eq?: number;
      /** Both ends included. */ between?: [number, number];
    }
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
  id: string;
  icon: string;
  rarity: Rarity | 'auto';
  secret?: boolean;
  name?: Label;
  description?: Label;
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
  id: string;
  emblem: string;
  color: string;
  score: { metric: MetricId; weight: number; invert?: boolean }[];
  rarity: Rarity;
  name?: Label;
  description?: Label;
  /** The minimum to be eligible for it. */
  when?: Cond;
  years?: Years;
  /** Id in the `images` of the rules file; it takes the place of the figure. */
  image?: string;
}
export interface ModifierRule {
  id: string;
  when: Cond;
  name?: Label;
  years?: Years;
}
export interface RulePack {
  archetypes: ArchetypeRule[];
  modifiers: ModifierRule[];
  badges: BadgeRule[];
  /** Own images, id → data URI. */ images?: Record<string, string>;
}

/** What a rule chose about how it looks. Each part is absent when the design decides. */
export interface Look {
  shape?: BadgeShape;
  color?: RuleColor;
  /** Id in `ProfileResult.images`. */ image?: string;
}
export type EarnedBadge = { id: string; icon: string; rarity: Rarity } & Look;

export interface ProfileResult {
  archetype: {
    id: string;
    score: number;
    second: string | null;
    emblem?: string;
    color?: string;
    image?: string;
  } | null;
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

export interface CondPart {
  id: MetricId;
  value: number;
  target: number;
  op: 'gte' | 'gt' | 'lte' | 'lt' | 'eq' | 'between';
  /** The upper end of `between`. */ targetMax?: number;
  met: boolean;
}
export interface CondRatio {
  ratio: number;
  parts: CondPart[];
  known: boolean;
}

/** Who is being evaluated: what rules limited to some years or people need. */
export interface ProfileContext {
  year?: number;
  personId?: string;
}
