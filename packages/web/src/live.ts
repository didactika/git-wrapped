import { buildBundle, resolvePeriod, type WrappedBundle } from '@git-wrapped/core';
import { GitHub, collectViewer } from '@git-wrapped/collect';
import type { PersonFile } from './types';

/** Recomputes the whole Wrapped in the browser from the GitHub token of the session. Nothing leaves the browser. */
export async function buildLive(token: string, o: { orgs?: string[]; onProgress?: (m: string) => void; now?: Date } = {}): Promise<PersonFile> {
  const r = await collectViewer(new GitHub({ token }), { orgs: o.orgs, onProgress: o.onProgress });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = o.now ?? new Date();
  const bundles: Record<string, WrappedBundle> = {};
  const years = new Set(r.events.commits.map((c) => Number(c.date.slice(0, 4))));
  years.add(now.getUTCFullYear());
  for (const y of [...years].sort()) {
    const p = resolvePeriod({ mode: 'calendar-year', year: y }, now);
    bundles[p.label] = buildBundle({ person: { id: r.login, name: r.name, login: r.login }, events: r.events, period: p, tz, me: [r.login], sources: ['github'], now });
  }
  return { v: 1, id: r.login, name: r.name, login: r.login, current: String(now.getUTCFullYear()), bundles };
}
