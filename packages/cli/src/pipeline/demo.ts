import {
  eventsUntil,
  parseConfig,
  DEFAULT_PACK,
  resolvePeriod,
  DEMO_PERSONA,
  syntheticEvents,
  syntheticOrg,
  showcaseTeam,
  SHOWCASE_HOST,
} from '@git-wrapped/core';
import { loadModules, modulePack } from '../modules';
import type { Assembled } from '@git-wrapped/collect/node';
import type { Log } from './pipeline.types';
import { allModuleRefs } from './module-data';
import { writeSite } from './write/write-site';

/** The demonstration person. It is invented up to 31 December and cut at the time of the build: nothing happens after "now". */
export function demoAssembled(now: Date): Assembled {
  const year = now.getUTCFullYear();
  const { events } = eventsUntil(syntheticEvents(7, DEMO_PERSONA, `${year - 3}-01-01`, `${year}-12-31`), now);
  return {
    person: { id: 'demo', name: 'Demo Persona', accounts: [{ platform: 'github', login: 'demo-user' }] },
    events,
    sources: ['demo'],
  };
}

/** The invented team of a demonstration, cut at the time of the build like the demonstration person. */
export function showcaseAssembled(now: Date): Assembled[] {
  const year = Number(resolvePeriod({ mode: 'calendar-year' }, now).start.slice(0, 4));
  return showcaseTeam(year).map((p) => ({
    person: { id: p.id, name: p.name, accounts: [{ platform: 'gitea' as const, host: SHOWCASE_HOST, login: p.login }] },
    events: eventsUntil(p.events, now).events,
    sources: ['demo'],
  }));
}

/** Demonstration site with synthetic data: a fictional person and an example organisation. With modules, their demonstration data too. */
export async function buildDemo(o: {
  out: string;
  webDir?: string;
  now?: Date;
  title?: string;
  log?: Log;
  domain?: string;
  modules?: string[];
  cwd?: string;
}): Promise<void> {
  const now = o.now ?? new Date();
  // The current year by the change-of-year rule: in January it is still the one that has just ended, which is the one with data.
  const year = Number(resolvePeriod({ mode: 'calendar-year' }, now).start.slice(0, 4));
  const from = `${year - 3}-01-01`;
  const to = `${year}-12-31`;
  const log = o.log ?? console.log;
  const cfg = parseConfig(
    `title: ${JSON.stringify(o.title ?? 'git-wrapped demo')}\ndemo: true\n${o.domain ? `domain: ${o.domain}\n` : ''}period:\n  mode: calendar-year\n  year: ${year}\n`,
  );
  const cwd = o.cwd ?? process.cwd();
  const mods = await loadModules(allModuleRefs(cfg, o.modules), { cwd, log });
  const assembled: Assembled[] = [demoAssembled(now)];
  for (const p of syntheticOrg(21, from, to))
    assembled.push({
      person: {
        id: p.id,
        name: p.name,
        accounts: [{ platform: 'github', login: p.name.split(' ')[0]!.toLowerCase() }],
      },
      events: eventsUntil(p.events, now).events,
      sources: ['demo'],
    });
  await writeSite({
    cfg,
    assembled,
    out: o.out,
    webDir: o.webDir,
    now,
    env: {},
    demoId: 'demo',
    pack: modulePack(mods) === DEFAULT_PACK ? undefined : modulePack(mods),
    log,
    modules: mods,
  });
}
