import {
  redact,
  secretsFromEnv,
  type AnalyticsConfig,
  type AnalyticsEngine,
  type WrappedConfig,
} from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect';
import { parseConnection } from './connection/connection';
import type { Connection } from './connection/connection.types';
import { buildModel } from './model/model';
import { counts, TABLE_NAMES } from './model/schema';
import type { Counts } from './model/schema';
import type { Writer } from './writers/common.types';
import { mongoWriter } from './writers/mongodb';
import { mysqlWriter } from './writers/mysql';
import { neo4jWriter } from './writers/neo4j';
import { postgresWriter } from './writers/postgresql';

export * from './connection/connection.types';
export * from './connection/connection';
export * from './model/model';
export * from './model/schema.types';
export * from './model/schema';
export * from './settings-db';

const WRITERS: Record<AnalyticsEngine, (c: Connection) => Promise<Writer>> = {
  neo4j: neo4jWriter,
  mongodb: mongoWriter,
  mysql: mysqlWriter,
  postgresql: postgresWriter,
};

export interface ExportOptions {
  engine: AnalyticsEngine;
  section: AnalyticsConfig;
  cfg: Pick<WrappedConfig, 'title' | 'timezone' | 'period'>;
  env: Record<string, string | undefined>;
  /** Collects or reads the data: only called when the address is valid. */
  load: () => Promise<Assembled[]>;
  dryRun?: boolean;
  now?: Date;
  log: (m: string) => void;
}

const describe = (n: Counts): string =>
  TABLE_NAMES.filter((t) => t !== 'instance')
    .map((t) => `${t} ${n[t]}`)
    .join(', ');

/** Message of a failure of the driver or the server, without credentials or connection data. */
export function safeMessage(e: unknown, secrets: string[]): string {
  const err = e as { message?: string; code?: unknown };
  let message = String(err?.message || err?.code || 'unknown error')
    .split('\n')[0]!
    .slice(0, 500);
  for (const s of secrets) if (s.length >= 4) message = message.split(s).join('***');
  return redact(message, secrets);
}

export async function runExport(o: ExportOptions): Promise<Counts> {
  // No connection in a dry run: the address is not needed.
  const connection = o.dryRun ? null : parseConnection(o.engine, o.section, o.env);
  const model = buildModel({
    cfg: o.cfg,
    assembled: await o.load(),
    instance: o.section.instance,
    commitMessages: o.section.commit_messages,
    now: o.now ?? new Date(),
    log: o.log,
  });
  if (!connection) {
    o.log(`dry run, nothing written: ${o.engine}, instance “${model.instance}”: ${describe(counts(model))}`);
    return counts(model);
  }
  const secrets = [...connection.secrets, ...secretsFromEnv(o.env, [o.section.url_env, o.section.password_env])];
  if (!connection.tls) o.log(`warning: the connection to ${connection.host} is not encrypted`);
  let writer: Writer | undefined;
  try {
    writer = await WRITERS[o.engine](connection);
    const written = await writer.write(model);
    o.log(`exported to ${o.engine}, instance “${model.instance}”: ${describe(written)}`);
    return written;
  } catch (e) {
    throw new Error(`The export to ${o.engine} failed: ${safeMessage(e, secrets)}`);
  } finally {
    await writer?.close().catch(() => {
      /* the main failure is already reported */
    });
  }
}
