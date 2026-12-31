import {
  buildBundle,
  eventsOfYears,
  eventsUntil,
  localTime,
  offeredBundles,
  resolvePeriod,
  yearAvailable,
  type YearsRule,
} from '@git-wrapped/core';
import { GitHub, collectViewer } from '@git-wrapped/collect';
import type { PersonFile } from './site.types';

/**
 * Recomputes the whole Wrapped in the browser from the GitHub token of the session. Nothing leaves the browser.
 * Which year is the current one follows the rule of the site (its time zone and its `rollover` day), like the build.
 * The years the site does not publish stay out here too.
 */
export async function buildLive(
  token: string,
  o: {
    orgs?: string[];
    onProgress?: (m: string) => void;
    now?: Date;
    timezone?: string;
    rollover?: string;
    years?: YearsRule;
    publishOn?: string | null;
  } = {},
): Promise<PersonFile> {
  const r = await collectViewer(new GitHub({ token }), { orgs: o.orgs, onProgress: o.onProgress });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = o.now ?? new Date();
  const rule = o.years;
  const shown = (year: number) =>
    !rule ||
    yearAvailable(rule, year, { now, timezone: o.timezone ?? tz, publishOn: o.publishOn, rollover: o.rollover });
  const yearOf = (d: string) => Number(localTime(d, tz).date.slice(0, 4));
  const events = eventsOfYears(eventsUntil(r.events, now).events, (d) => shown(yearOf(d)));
  const main = resolvePeriod({ mode: 'calendar-year', rollover: o.rollover }, now, o.timezone ?? tz);
  const years = new Set(events.commits.map((c) => yearOf(c.date)));
  years.add(Number(main.label));
  const all = [...years]
    .filter(shown)
    .sort()
    .map((year) =>
      buildBundle({
        person: { id: r.login, name: r.name, login: r.login },
        events,
        period: resolvePeriod({ mode: 'calendar-year', year }, now),
        tz,
        me: [r.login],
        sources: ['github'],
        now,
      }),
    );
  return {
    v: 1,
    id: r.login,
    name: r.name,
    login: r.login,
    ...(offeredBundles(all, main) ?? { bundles: {}, current: main.label }),
  };
}
