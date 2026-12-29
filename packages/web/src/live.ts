import { buildBundle, eventsUntil, localTime, offeredBundles, resolvePeriod } from '@git-wrapped/core';
import { GitHub, collectViewer } from '@git-wrapped/collect';
import type { PersonFile } from './types';

/**
 * Recomputes the whole Wrapped in the browser from the GitHub token of the session. Nothing leaves the browser.
 * Which year is the current one follows the rule of the site (its time zone and its `rollover` day), like the build.
 */
export async function buildLive(token: string, o: { orgs?: string[]; onProgress?: (m: string) => void; now?: Date; timezone?: string; rollover?: string } = {}): Promise<PersonFile> {
  const r = await collectViewer(new GitHub({ token }), { orgs: o.orgs, onProgress: o.onProgress });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = o.now ?? new Date();
  const { events } = eventsUntil(r.events, now);
  const main = resolvePeriod({ mode: 'calendar-year', rollover: o.rollover }, now, o.timezone ?? tz);
  const years = new Set(events.commits.map((c) => Number(localTime(c.date, tz).date.slice(0, 4))));
  years.add(Number(main.label));
  const all = [...years].sort().map((year) => buildBundle({ person: { id: r.login, name: r.name, login: r.login }, events, period: resolvePeriod({ mode: 'calendar-year', year }, now), tz, me: [r.login], sources: ['github'], now }));
  return { v: 1, id: r.login, name: r.name, login: r.login, ...(offeredBundles(all, main) ?? { bundles: {}, current: main.label }) };
}
