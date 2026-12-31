import {
  resolvePeriod,
  type PersonEvents,
  type ResolvedPeriod,
  type WrappedConfig,
  localTime,
  eventsOfYears,
  yearAvailable,
} from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect/node';
import type { Shown } from './pipeline.types';

export const shownYears = (cfg: WrappedConfig, now: Date): Shown => {
  const y = cfg.years;
  if (!y) return null;
  const rule = { open: y.open, automaticFrom: y.automatic_from, closed: y.closed };
  return (year) =>
    yearAvailable(rule, year, {
      now,
      timezone: cfg.timezone,
      publishOn: cfg.publish_on,
      rollover: cfg.period.rollover,
    });
};

export const yearOf = (p: ResolvedPeriod): number => Number(p.start.slice(0, 4));

/** The events of the published years. The demonstration person shows all of theirs. */
export function visibleEvents(a: Assembled, cfg: WrappedConfig, shown: Shown): PersonEvents {
  return !shown || a.person.id === 'demo'
    ? a.events
    : eventsOfYears(a.events, (d) => shown(Number(localTime(d, cfg.timezone).date.slice(0, 4))));
}

/** The periods a person can have a Wrapped of: the current one and, with history, the calendar years with activity. */
export function periodsFor(events: PersonEvents, cfg: WrappedConfig, now: Date): ResolvedPeriod[] {
  const main = resolvePeriod(cfg.period, now, cfg.timezone);
  if (cfg.period.mode !== 'calendar-year' || cfg.history !== 'all') return [main];
  const dates = [
    ...events.commits.map((c) => c.date),
    ...events.pulls.map((p) => p.createdAt),
    ...events.pulls.flatMap((p) => (p.mergedAt ? [p.mergedAt] : [])),
    ...events.reviews.map((r) => r.date),
    ...events.issues.map((i) => i.createdAt),
  ];
  const years = new Set(
    dates
      .filter((d) => !(Date.parse(d) > now.getTime()))
      .map((d) => Number(localTime(d, cfg.timezone).date.slice(0, 4))),
  );
  const others = [...years].sort().map((year) => resolvePeriod({ mode: 'calendar-year', year }, now, cfg.timezone));
  return [main, ...others.filter((p) => p.label !== main.label)];
}

/** The periods that are published, of the events of the published years. */
export function publishedPeriods(events: PersonEvents, cfg: WrappedConfig, now: Date, shown: Shown): ResolvedPeriod[] {
  const all = periodsFor(events, cfg, now);
  return shown ? all.filter((p) => shown(yearOf(p))) : all;
}
