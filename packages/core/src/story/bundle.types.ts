import type { ExtraSlide } from '../shared/ext.types';
import type { ProfileResult, RulePack } from '../rules/rules.types';
import type { Stats } from '../stats/stats.types';
import type { PersonEvents } from '../activity/events.types';
import type { ResolvedPeriod } from '../activity/period.types';

export interface SlideMeta {
  id: string;
  act: number;
  /** Statistics it must have (not null) to be shown. */
  requires?: string[];
  check?: (s: Stats) => boolean;
}
export interface WrappedBundle {
  v: 1;
  person: { id: string; name: string; login?: string };
  generatedAt: string;
  period: ResolvedPeriod;
  tz: string;
  stats: Stats;
  profile: ProfileResult;
  slides: string[];
  years: { year: number; commits: number; additions: number; deletions: number }[];
  sources: string[];
  demo?: boolean;
}

export interface BuildInput {
  person: { id: string; name: string; login?: string };
  events: PersonEvents;
  period: ResolvedPeriod;
  tz?: string;
  me?: string[];
  /** See `ComputeOptions.labels`. */
  labels?: ReadonlyMap<string, string>;
  pack?: RulePack;
  /** Screens that modules bring. */
  extraSlides?: ExtraSlide[];
  sources?: string[];
  demo?: boolean;
  now?: Date;
}
