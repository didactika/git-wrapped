import {
  buildBundle,
  offeredBundles,
  DEFAULT_PACK,
  resolvePeriod,
  type PersonEvents,
  type ResolvedPeriod,
  type WrappedBundle,
  type WrappedConfig,
  localTime,
  inPeriod,
} from '@git-wrapped/core';
import { syncArchive, type Kept, type Synced } from '../archive';
import { administers } from '../access/auth';
import { demoData } from '../modules';
import type { Assembled } from '@git-wrapped/collect/node';
import type { WriteOptions, ModuleDataByPeriod, Shown, PersonFile } from './pipeline.types';
import { periodsFor, yearOf, visibleEvents, publishedPeriods } from './periods';
import { shownLogin, summarize } from './people';

/** Computes the Wrapped of one period of a person. `data`: what the modules gave, by person and period. */
function computer(
  a: Assembled,
  o: WriteOptions,
): (events: PersonEvents, period: ResolvedPeriod, data?: ModuleDataByPeriod) => WrappedBundle {
  const { cfg, now, modules: mods } = o;
  const common = {
    person: { id: a.person.id, name: a.person.name, login: shownLogin(a.person) },
    tz: cfg.timezone,
    me: a.person.accounts.map((x) => x.login),
    sources: a.sources,
    now,
    demo: cfg.demo || a.person.id === 'demo',
    pack: o.pack,
    extraSlides: mods?.extraSlides,
    labels: o.labels,
  };
  return (events, period, data) => {
    // The demonstration person brings its synthetic data; the others, those of the period and no other.
    const ext =
      a.person.id === 'demo' && mods
        ? demoData(mods, 'demo', Number(period.end.slice(0, 4)))
        : data?.get(a.person.id)?.get(period.label);
    return buildBundle({ ...common, period, events: { ...events, ext: ext ?? events.ext } });
  };
}

/** Reconciles the archive of closed years with what was read. */
export function keepYears(assembled: Assembled[], o: WriteOptions, shown: Shown): Promise<Synced> {
  const { cfg, now } = o;
  const { data, ...options } = o.archive!;
  return syncArchive(data, {
    ...options,
    cfg,
    now,
    log: o.log,
    assembled,
    pack: o.pack ?? DEFAULT_PACK,
    shown: shown ?? (() => true),
    publicOnly: !!options.publicOnly,
    periods: (a) => periodsFor(a.events, cfg, now),
    compute: (a, period) => ({
      bundle: computer(a, o)(a.events, period, o.previewData ?? o.moduleData),
      row: summarize(a, now, cfg.timezone, period),
    }),
  });
}

/**
 * The Wrapped of a person: those of the published years and, apart, those of the hidden ones, which are only built for an
 * administrator of an encrypted instance. null when the person has nothing at all; with something in hidden years only, there is
 * a person without a published year.
 */
export function bundlesFor(
  a: Assembled,
  o: WriteOptions,
  shown: Shown,
  kept?: Map<number, Kept>,
): { file: PersonFile; hidden: WrappedBundle[] } | null {
  const { cfg, now } = o;
  if (!a.events.commits.length && !a.events.pulls.length && !a.events.reviews.length && !kept) return null;
  const login = shownLogin(a.person);
  const main = resolvePeriod(cfg.period, now, cfg.timezone);
  const compute = computer(a, o);
  /** An archived year under the current name; its totals by year name only the years that are published. */
  const archived = (hidden: boolean): WrappedBundle[] =>
    [...(kept ?? [])]
      .filter(([year]) => (!shown || shown(year)) !== hidden)
      .map(([, k]) => ({
        ...k.bundle,
        person: { id: a.person.id, name: a.person.name, login },
        years: k.bundle.years.filter((y) => !shown || hidden || shown(y.year)),
      }));
  const build = (events: PersonEvents, periods: ResolvedPeriod[], data?: ModuleDataByPeriod, hidden = false) =>
    offeredBundles(
      [...periods.filter((p) => !kept?.has(yearOf(p))).map((p) => compute(events, p, data)), ...archived(hidden)],
      main,
    );
  const person = { v: 1 as const, id: a.person.id, name: a.person.name, login };
  if (!shown || a.person.id === 'demo') {
    const all = build(a.events, periodsFor(a.events, cfg, now), o.moduleData);
    return all ? { file: { ...person, ...all }, hidden: [] } : null;
  }
  // Every year with activity is a period of its own; with “history: period” only what happened in that one counts.
  const counted =
    cfg.history === 'all' ||
    [
      ...a.events.commits.map((c) => c.date),
      ...a.events.pulls.map((p) => p.createdAt),
      ...a.events.reviews.map((r) => r.date),
    ].some((d) => inPeriod(d, main.start, main.end, cfg.timezone));
  if (!counted && !kept) return null;
  const events = visibleEvents(a, cfg, shown);
  const open = build(events, publishedPeriods(events, cfg, now, shown), o.moduleData);
  const previewed = cfg.encrypt && administers(a.person.accounts, cfg.admins);
  const hidden = previewed
    ? build(
        a.events,
        periodsFor(a.events, cfg, now).filter((p) => !shown(yearOf(p))),
        o.previewData ?? o.moduleData,
        true,
      )
    : null;
  return {
    file: { ...person, ...(open ?? { bundles: {}, current: '' }) },
    hidden: Object.values(hidden?.bundles ?? {}),
  };
}

/**
 * Every year with something in it, published or not, and for how many people: what the administrators of an encrypted
 * instance see before enabling one. With “history: period”, only the chosen period counts.
 */
export function activeYears(
  assembled: Assembled[],
  cfg: WrappedConfig,
  now: Date,
  kept?: Synced['kept'],
): { year: number; people: number }[] {
  const main = resolvePeriod(cfg.period, now, cfg.timezone);
  const count = new Map<number, number>();
  for (const a of assembled) {
    if (a.person.id === 'demo') continue;
    const dates = [
      ...a.events.commits.map((c) => c.date),
      ...a.events.pulls.map((p) => p.createdAt),
      ...a.events.reviews.map((r) => r.date),
    ];
    const years = new Set(
      dates
        .filter((d) => cfg.history === 'all' || inPeriod(d, main.start, main.end, cfg.timezone))
        .map((d) => Number(localTime(d, cfg.timezone).date.slice(0, 4))),
    );
    for (const y of kept?.get(a.person.id)?.keys() ?? []) years.add(y);
    for (const y of years) count.set(y, (count.get(y) ?? 0) + 1);
  }
  return [...count].map(([year, people]) => ({ year, people })).sort((a, b) => b.year - a.year);
}
