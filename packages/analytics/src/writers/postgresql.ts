import pg from 'pg';
import type { Connection } from '../connection/connection.types';
import { SqlWriter, textType } from './sql';
import type { Dialect, SqlClient } from './sql.types';

export const postgresDialect: Dialect = {
  type: (t) =>
    textType(t, (n) => `VARCHAR(${n})`) ??
    { int: 'INTEGER', num: 'DOUBLE PRECISION', bool: 'BOOLEAN', time: 'TIMESTAMPTZ', text: 'TEXT' }[t as 'int'],
  placeholder: (n) => `$${n}`,
  tableOptions: '',
  inlineIndexes: false,
  // One session lock per database: two exports at once neither overwrite each other nor create the schema at the same time.
  lock: async (c) => {
    await c.query("SELECT pg_advisory_lock(hashtext('git-wrapped'))");
  },
  unlock: async (c) => {
    await c.query("SELECT pg_advisory_unlock(hashtext('git-wrapped'))");
  },
  existing:
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = current_schema() AND table_name LIKE 'gw\\_%'",
};

export async function postgresClient(c: Connection): Promise<SqlClient> {
  const client = new pg.Client({
    host: c.host,
    port: c.port ?? 5432,
    user: c.user,
    password: c.password,
    database: c.database,
    ssl: c.tls ? { rejectUnauthorized: true } : false,
    connectionTimeoutMillis: 15000,
    application_name: 'git-wrapped',
  });
  client.on('error', () => {
    /* the next statement fails with the reason */
  });
  await client.connect();
  return { query: async (sql, params) => (await client.query(sql, params)).rows, end: () => client.end() };
}

export const postgresWriter = async (c: Connection) => new SqlWriter(await postgresClient(c), postgresDialect);
