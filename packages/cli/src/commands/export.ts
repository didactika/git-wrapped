import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANALYTICS_ENGINES, type AnalyticsEngine } from '@git-wrapped/core';
import { assemblePeople } from '@git-wrapped/collect/node';
import { readEffective } from '../settings-store';
import { openStored } from '../access/credentials';
import { collectDataset, loadDataset, reportBots, reportDataset } from '../pipeline';

export interface ExportCommand {
  to?: string;
  cache: string;
  fromCache?: boolean;
  dryRun?: boolean;
  env?: Record<string, string | undefined>;
  now?: Date;
  log?: (m: string) => void;
  /** For tests. By default, the package bundled next to the command line, loaded only here. */
  load?: () => Promise<typeof import('@git-wrapped/analytics')>;
}

const bundled = () =>
  import(new URL('./analytics.js', import.meta.url).href) as Promise<typeof import('@git-wrapped/analytics')>;

/** `git-wrapped export`: the same data as `build`, written to a database. */
export async function exportFromConfig(cfgPath: string, o: ExportCommand): Promise<void> {
  const log = o.log ?? console.log;
  const env = o.env ?? process.env;
  const now = o.now ?? new Date();
  const { config: cfg, sealed } = readEffective(cfgPath);
  const section = cfg.analytics;
  if (!section)
    throw new Error(
      'To export, add the “analytics” section with the name of the instance to the configuration, for example “analytics: { instance: my-team }”.',
    );
  const engine = (o.to ?? section.engine) as AnalyticsEngine | undefined;
  if (!engine || !ANALYTICS_ENGINES.includes(engine))
    throw new Error(`Name the engine with “--to” (or “analytics.engine”): ${ANALYTICS_ENGINES.join(', ')}.`);
  if (cfg.encrypt && !section.export_readable_data_of_encrypted_instance) {
    throw new Error(
      'This instance is encrypted (“encrypt: true”) and the database would keep its data readable. If that is what you want, add “export_readable_data_of_encrypted_instance: true” in “analytics”.',
    );
  }
  const { runExport } = await (o.load ?? bundled)();
  const saved = await openStored(cfg, env, sealed);
  if (saved.failed[0]) throw saved.failed[0];
  saved.unused.forEach((e) => log(`warning: ${e.message}`));
  await runExport({
    engine,
    section,
    cfg,
    env,
    now,
    dryRun: o.dryRun,
    log,
    load: async () => {
      const dataset =
        o.fromCache && existsSync(resolve(o.cache))
          ? loadDataset(o.cache)
          : await collectDataset(cfg, saved.env, log, now);
      reportDataset(dataset, log);
      const bots: string[] = [];
      const assembled = assemblePeople(dataset.events, cfg.people, {
        mode: cfg.people_mode,
        exclude: cfg.exclude,
        names: dataset.names,
        onBot: (a) => bots.push(a),
      });
      reportBots(bots, log);
      return assembled;
    },
  });
}
