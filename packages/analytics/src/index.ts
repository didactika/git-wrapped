import { redact, secretsFromEnv, type AnalyticsConfig, type AnalyticsEngine, type WrappedConfig } from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect';
import { parseConnection, type Connection } from './connection';
import { buildModel } from './model';
import { counts, TABLE_NAMES, type Counts } from './schema';
import type { Writer } from './writers/common';
import { mongoWriter } from './writers/mongodb';
import { mysqlWriter } from './writers/mysql';
import { neo4jWriter } from './writers/neo4j';
import { postgresWriter } from './writers/postgresql';

export * from './connection';
export * from './model';
export * from './schema';

const WRITERS: Record<AnalyticsEngine, (c: Connection) => Promise<Writer>> = { neo4j: neo4jWriter, mongodb: mongoWriter, mysql: mysqlWriter, postgresql: postgresWriter };

export interface ExportOptions {
  engine: AnalyticsEngine;
  section: AnalyticsConfig;
  cfg: Pick<WrappedConfig, 'title' | 'timezone' | 'period'>;
  env: Record<string, string | undefined>;
  /** Recoge o lee los datos: solo se llama cuando la dirección es válida. */
  load: () => Promise<Assembled[]>;
  dryRun?: boolean;
  now?: Date;
  log: (m: string) => void;
}

const describe = (n: Counts): string => TABLE_NAMES.filter((t) => t !== 'instance').map((t) => `${t} ${n[t]}`).join(', ');

/** Mensaje de un fallo del controlador o del servidor, sin credenciales ni datos de la conexión. */
export function safeMessage(e: unknown, secrets: string[]): string {
  const err = e as { message?: string; code?: unknown };
  let message = String(err?.message || err?.code || 'error desconocido').split('\n')[0]!.slice(0, 500);
  for (const s of secrets) if (s.length >= 4) message = message.split(s).join('***');
  return redact(message, secrets);
}

export async function runExport(o: ExportOptions): Promise<Counts> {
  // Sin conexión en una ejecución de prueba: no hace falta la dirección.
  const connection = o.dryRun ? null : parseConnection(o.engine, o.section, o.env);
  const model = buildModel({ cfg: o.cfg, assembled: await o.load(), instance: o.section.instance, commitMessages: o.section.commit_messages, now: o.now ?? new Date(), log: o.log });
  if (!connection) {
    o.log(`prueba sin escribir: ${o.engine}, instancia «${model.instance}»: ${describe(counts(model))}`);
    return counts(model);
  }
  const secrets = [...connection.secrets, ...secretsFromEnv(o.env, [o.section.url_env, o.section.password_env])];
  if (!connection.tls) o.log(`aviso: la conexión con ${connection.host} no va cifrada`);
  let writer: Writer | undefined;
  try {
    writer = await WRITERS[o.engine](connection);
    const written = await writer.write(model);
    o.log(`exportado a ${o.engine}, instancia «${model.instance}»: ${describe(written)}`);
    return written;
  } catch (e) {
    throw new Error(`La exportación a ${o.engine} falló: ${safeMessage(e, secrets)}`);
  } finally {
    await writer?.close().catch(() => { /* ya se informa del fallo principal */ });
  }
}
