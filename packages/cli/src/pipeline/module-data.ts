import {
  computeStats,
  eventsUntil,
  moduleRefs,
  publicLogin,
  type ResolvedPeriod,
  type WrappedConfig,
} from '@git-wrapped/core';
import type { PersonActivity } from '@git-wrapped/module-api';
import { runProviders, type CompiledModules } from '../modules';
import type { Assembled } from '@git-wrapped/collect/node';
import type { Log, ModuleDataByPeriod } from './pipeline.types';
import { shownYears, visibleEvents, publishedPeriods } from './periods';

/** The totals of each person in a period, for the modules: what was done until `now`, and only of the people who did something. */
function activityOf(
  assembled: Assembled[],
  period: ResolvedPeriod,
  tz: string,
  now: Date,
): Record<string, PersonActivity> {
  const out: Record<string, PersonActivity> = {};
  for (const a of assembled) {
    const s = computeStats(eventsUntil(a.events, now).events, period, {
      tz,
      me: a.person.accounts.map((x) => x.login),
    });
    const totals = {
      commits: s['volume.commits'],
      reviews: s['collab.reviewsGiven'] ?? 0,
      pullRequests: s['collab.prsOpened'] ?? 0,
      activeDays: s['volume.activeDays'],
      longestStreak: s['streak.longest'],
      repositories: s['volume.repos'],
      languages: s['code.langCount'],
    };
    if (totals.commits || totals.reviews || totals.pullRequests)
      out[a.person.id] = { ...totals, monthly: s['volume.monthly'] };
  }
  return out;
}

/**
 * Runs the data providers of the modules once per period and stores each person's result in `ext`, by period:
 * the data of one period never reach the Wrapped of another. With `years`, the providers are asked only about the published ones,
 * unless `everyYear` (the previews of the administrators).
 */
export function attachModuleData(
  mods: CompiledModules | null,
  cfg: WrappedConfig,
  dirs: { cwd: string; baseDir: string },
  assembled: Assembled[],
  now: Date,
  log: Log,
  everyYear = false,
): ModuleDataByPeriod {
  const out: ModuleDataByPeriod = new Map();
  if (!mods) return out;
  // Modules receive the same that can be published: never an e-mail address or the Bitbucket account_id.
  const people = assembled.map((a) => ({
    id: a.person.id,
    name: a.person.name,
    logins: a.person.accounts.filter((x) => x.platform !== 'bitbucket').map((x) => publicLogin(x.login)),
  }));
  const periods = new Map<string, ResolvedPeriod>();
  const shown = everyYear ? null : shownYears(cfg, now);
  const visible = assembled.map((a) => ({ ...a, events: visibleEvents(a, cfg, shown) }));
  for (const a of visible)
    for (const p of publishedPeriods(a.events, cfg, now, a.person.id === 'demo' ? null : shown))
      periods.set(p.label, p);
  const list = [...periods.values()].sort((a, b) => a.end.localeCompare(b.end));
  const activity = new Map(
    mods.modules.some((m) => m.def.data?.provide)
      ? list.map((p) => [p.label, activityOf(visible, p, cfg.timezone, now)] as const)
      : [],
  );
  const data = runProviders(mods, {
    ...dirs,
    people,
    periods: list.map((p) => ({ start: p.start, end: p.end, label: p.label })),
    activity,
    log,
  });
  for (const [label, byPerson] of data)
    for (const [id, d] of byPerson) out.set(id, (out.get(id) ?? new Map()).set(label, d));
  return out;
}

/** Joins the modules of the configuration with those of the command line, without repeating paths. */
export function allModuleRefs(cfg: WrappedConfig, extra: string[] = []): ReturnType<typeof moduleRefs> {
  const refs = moduleRefs(cfg);
  for (const p of extra.map((x) => x.trim()).filter(Boolean))
    if (!refs.some((r) => r.path === p)) refs.push({ path: p, options: {} });
  return refs;
}
