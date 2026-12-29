import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANALYTICS_ENGINES, maskEmails, parseConfig, type AnalyticsEngine } from '@git-wrapped/core';
import { assemblePeople } from '@git-wrapped/collect/node';
import { readLimited } from './harden';
import { collectDataset, loadDataset } from './pipeline';

export interface ExportCommand {
  to?: string; cache: string; fromCache?: boolean; dryRun?: boolean;
  env?: Record<string, string | undefined>; now?: Date; log?: (m: string) => void;
  /** Para las pruebas. Por defecto, el paquete empaquetado junto a la línea de órdenes, que solo se carga aquí. */
  load?: () => Promise<typeof import('@git-wrapped/analytics')>;
}

const bundled = () => import(new URL('./analytics.js', import.meta.url).href) as Promise<typeof import('@git-wrapped/analytics')>;

/** `git-wrapped export`: los mismos datos que `build`, escritos en una base de datos. */
export async function exportFromConfig(cfgPath: string, o: ExportCommand): Promise<void> {
  const log = o.log ?? console.log;
  const env = o.env ?? process.env;
  const now = o.now ?? new Date();
  const cfg = parseConfig(readLimited(cfgPath, 1024 * 1024, 'El archivo de configuración'));
  const section = cfg.analytics;
  if (!section) throw new Error('Para exportar, añada a la configuración la sección «analytics» con el nombre de la instancia, por ejemplo «analytics: { instance: mi-equipo }».');
  const engine = (o.to ?? section.engine) as AnalyticsEngine | undefined;
  if (!engine || !ANALYTICS_ENGINES.includes(engine)) throw new Error(`Indique el motor con «--to» (o «analytics.engine»): ${ANALYTICS_ENGINES.join(', ')}.`);
  if (cfg.encrypt && !section.export_readable_data_of_encrypted_instance) {
    throw new Error('Esta instancia está cifrada («encrypt: true») y la base de datos guardaría sus datos legibles. Si es lo que quiere, añada «export_readable_data_of_encrypted_instance: true» en «analytics».');
  }
  const { runExport } = await (o.load ?? bundled)();
  await runExport({
    engine, section, cfg, env, now, dryRun: o.dryRun, log,
    load: async () => {
      const dataset = o.fromCache && existsSync(resolve(o.cache)) ? loadDataset(o.cache) : await collectDataset(cfg, env, log, now);
      if (dataset.unmatched.length) log(`aviso: ${dataset.unmatched.length} autores sin cuenta asociada, por ejemplo ${maskEmails(dataset.unmatched.slice(0, 3).join(', '))}`);
      return assemblePeople(dataset.events, cfg.people, { mode: cfg.people_mode, exclude: cfg.exclude, names: dataset.names });
    },
  });
}
