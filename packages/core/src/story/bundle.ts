import { meets, placeSlides, type ExtraSlide } from '../shared/ext';
import { evaluateProfile, DEFAULT_PACK, type ProfileResult, type RulePack } from '../rules/rules';
import { computeStats, localTime, type Stats } from '../stats/stats';
import type { PersonEvents, ResolvedPeriod } from '../activity/events.types';

export interface SlideMeta {
  id: string;
  act: number;
  /** Statistics it must have (not null) to be shown. */
  requires?: string[];
  check?: (s: Stats) => boolean;
}

/** Seconds a normal screen of the story stays (`story.slide_seconds`). */
export const SLIDE_SECONDS = { min: 4, max: 30, default: 10 } as const;

/** Register of screens. A screen only exists if there are data for it. */
export const SLIDES: SlideMeta[] = [
  { id: 'open', act: 0 },
  { id: 'commits', act: 0, check: (s) => s['volume.commits'] > 0 },
  { id: 'lines', act: 0, check: (s) => s['volume.additions'] + s['volume.deletions'] > 0 },
  { id: 'calendar', act: 0, check: (s) => s['volume.activeDays'] > 0 },
  { id: 'streak', act: 0, check: (s) => s['streak.longest'] >= 2 },
  { id: 'biggest', act: 0, check: (s) => !!s['code.biggest'] },
  { id: 'clock', act: 1, check: (s) => s['volume.commits'] >= 5 },
  { id: 'chrono', act: 1, check: (s) => s['volume.commits'] >= 5 },
  { id: 'words', act: 1, check: (s) => s['text.words'].length >= 3 },
  { id: 'languages', act: 2, check: (s) => s['code.languages'].length >= 2 },
  { id: 'repos', act: 2, check: (s) => s['code.repos'].length >= 1 },
  { id: 'pipes', act: 2, requires: ['delivery.pipelines'] },
  { id: 'net', act: 4, check: (s) => !!s['collab.network'] && s['collab.network'].length >= 2 },
  { id: 'reviews', act: 4, check: (s) => s['collab.reviewsGiven'] !== null && (s['collab.reviewsGiven'] ?? 0) + (s['collab.reviewsReceived'] ?? 0) > 0 },
  { id: 'growth', act: 5, check: (s) => !!s.growth },
  { id: 'archetype', act: 5, check: (s) => s['volume.commits'] >= 5 },
  { id: 'badges', act: 5, check: (s) => s['volume.commits'] >= 5 },
  { id: 'print', act: 5, check: (s) => s['volume.commits'] >= 20 },
  { id: 'share', act: 5 },
];

/** The screens a person can be shown: that of the archetype needs one, and a rules file may leave nobody with any. */
export const storySlides = (slides: string[], profile: Pick<ProfileResult, 'archetype'>): string[] =>
  (profile.archetype ? slides : slides.filter((id) => id !== 'archetype'));

/** Identifiers of the screens that have data, in order. The screens of modules are placed according to their sheet. */
export function availableSlides(s: Stats, extra: ExtraSlide[] = []): string[] {
  const core = SLIDES.filter((m) => {
    for (const k of m.requires ?? []) { if ((s as unknown as Record<string, unknown>)[k] === null || (s as unknown as Record<string, unknown>)[k] === undefined) return false; }
    return m.check ? m.check(s) : true;
  });
  const mine = extra.filter((e) => meets(s.ext?.[e.module], e.when));
  return placeSlides(core, mine, SLIDES.map((m) => m.id));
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

/** Whether a Wrapped has something to tell: activity in the period or some screen besides the cover and the sharing one. */
export function hasActivity(b: WrappedBundle): boolean {
  const s = b.stats;
  return s['volume.commits'] > 0 || [s['collab.prsOpened'], s['collab.prsMerged'], s['collab.reviewsGiven'], s['collab.issuesOpened']].some((v) => (v ?? 0) > 0) || b.slides.some((id) => id !== 'open' && id !== 'share');
}

/**
 * The Wrapped that are offered: a year with nothing is not offered. The current one is that of the configured period and, if that one is empty, the
 * last earlier one with data. Returns null if none is left.
 */
export function offeredBundles(all: WrappedBundle[], main: ResolvedPeriod): { bundles: Record<string, WrappedBundle>; current: string } | null {
  const kept = all.filter(hasActivity).sort((a, b) => a.period.end.localeCompare(b.period.end));
  const current = kept.find((b) => b.period.label === main.label) ?? kept.filter((b) => b.period.end <= main.end).pop() ?? kept[0];
  return current ? { bundles: Object.fromEntries(kept.map((b) => [b.period.label, b])), current: current.period.label } : null;
}

export function buildBundle(inp: BuildInput): WrappedBundle {
  const tz = inp.tz ?? 'UTC';
  const now = inp.now ?? new Date();
  const stats = computeStats(inp.events, inp.period, { tz, me: inp.me ?? (inp.person.login ? [inp.person.login] : []), labels: inp.labels, asOf: localTime(now.toISOString(), tz).date });
  const profile = evaluateProfile(stats, inp.pack ?? DEFAULT_PACK, { year: Number(inp.period.start.slice(0, 4)), personId: inp.person.id });
  const years = new Map<number, { commits: number; additions: number; deletions: number }>();
  for (const c of inp.events.commits) {
    if (c.merge) continue;
    const y = Number(localTime(c.date, tz).date.slice(0, 4));
    const r = years.get(y) ?? { commits: 0, additions: 0, deletions: 0 };
    r.commits++; r.additions += c.additions; r.deletions += c.deletions; years.set(y, r);
  }
  return {
    v: 1,
    person: inp.person,
    generatedAt: now.toISOString(),
    period: inp.period,
    tz,
    stats,
    profile,
    slides: storySlides(availableSlides(stats, inp.extraSlides), profile),
    years: [...years.entries()].sort((a, b) => a[0] - b[0]).map(([year, v]) => ({ year, ...v })),
    sources: inp.sources ?? [],
    demo: inp.demo,
  };
}
