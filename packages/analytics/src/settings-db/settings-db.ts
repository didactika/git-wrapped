/**
 * The settings the administration saves, in a database: one table or collection that revisions are only added to. PostgreSQL,
 * MySQL or MariaDB, and MongoDB. The sign-in service saves there and `git-wrapped settings pull` brings them to a build.
 *
 * The sealed credentials have a table of their own, one row for each name, replaced and deleted in place. It is made when the first
 * one is saved too, so that an installation that already holds settings needs no step.
 */
import { parseSealed } from '@git-wrapped/core';
import type { RevisionLog, Row } from '../../../../auth/worker/src/revisions';
import { fromEnv, parseConnection } from '../connection/connection';
import type { Connection } from '../connection/connection.types';
import { mongoClient } from '../writers/mongodb';
import { mysqlClient } from '../writers/mysql';
import { postgresClient } from '../writers/postgresql';
import type { SqlClient } from '../writers/sql.types';

type Env = Record<string, string | undefined>;

export const SETTINGS_TABLE = 'wrapped_settings';
export const CREDENTIALS_TABLE = 'wrapped_credentials';

export interface SettingsDatabase extends RevisionLog {
  /** Creates the table or collection. Only the command that writes the first settings does it. */
  create(): Promise<void>;
  /** Values that cannot appear in any message. */
  secrets: string[];
  /** Set when the connection is not encrypted. */
  plaintextHost?: string;
}

const ENGINES = {
  postgresql: 'postgresql',
  postgres: 'postgresql',
  mysql: 'mysql',
  mongodb: 'mongodb',
  'mongodb+srv': 'mongodb',
} as const;

/** The database of `SETTINGS_DATABASE_URL` (or `…_FILE`), if there is one. Its address is checked here and never repeated. */
export function settingsDatabase(env: Env): SettingsDatabase | undefined {
  const address = fromEnv(env, 'SETTINGS_DATABASE_URL');
  if (!address) return undefined;
  const scheme = address.trim().split(':')[0]!.toLowerCase();
  if (!Object.hasOwn(ENGINES, scheme))
    throw new Error(
      'SETTINGS_DATABASE_URL must start with postgresql://, mysql:// (also for MariaDB), mongodb:// or mongodb+srv://.',
    );
  const engine = ENGINES[scheme as keyof typeof ENGINES];
  const connection = parseConnection(
    engine,
    {
      url_env: 'SETTINGS_DATABASE_URL',
      user_env: 'SETTINGS_DATABASE_USER',
      password_env: 'SETTINGS_DATABASE_PASSWORD',
      allow_plaintext_to_hosts: (env.SETTINGS_DATABASE_PLAINTEXT_HOSTS ?? '')
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean),
    },
    env,
    'SETTINGS_DATABASE_PLAINTEXT_HOSTS',
  );
  const log = engine === 'mongodb' ? mongoLog(connection) : sqlLog(connection);
  return { ...log, secrets: connection.secrets, ...(connection.tls ? {} : { plaintextHost: connection.host }) };
}

type Backend = RevisionLog & { create(): Promise<void> };

function sqlLog(c: Connection): Backend {
  const postgres = c.engine === 'postgresql';
  const p = (n: number) => (postgres ? `$${n}` : '?');
  const text = postgres ? 'TEXT' : 'MEDIUMTEXT';
  const run = async <T>(work: (db: SqlClient) => Promise<T>): Promise<T> => {
    const db = await (postgres ? postgresClient : mysqlClient)(c);
    try {
      return await work(db);
    } finally {
      await db.end().catch(() => {
        /* the statement is done or has failed already */
      });
    }
  };
  // Nothing saved yet: the table is only there after the first settings.
  const noTable = (e: unknown) => {
    const code = (e as { code?: string }).code;
    return code === '42P01' || code === 'ER_NO_SUCH_TABLE';
  };
  const select = (sql: string, params: unknown[] = []) =>
    run((db) => db.query(sql, params)).catch((e) => {
      if (noTable(e)) return [];
      throw e;
    });
  const row = (r: Record<string, unknown> | undefined): Row | null =>
    r
      ? {
          revision: Number(r.revision),
          date: String(r.saved_at),
          message: String(r.message),
          settings: String(r.settings),
          rules: r.rules === null ? null : String(r.rules),
        }
      : null;
  const columns = 'revision, saved_at, message, settings, rules';
  const tail = postgres ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin';
  const createCredentials = async (db: SqlClient) => {
    try {
      await db.query(
        `CREATE TABLE IF NOT EXISTS ${CREDENTIALS_TABLE} (name VARCHAR(100) NOT NULL PRIMARY KEY, record TEXT NOT NULL)${tail}`,
      );
    } catch (e) {
      // PostgreSQL, when another connection made it at the same moment.
      const code = (e as { code?: string }).code;
      if (code !== '23505' && code !== '42P07') throw e;
    }
  };
  return {
    credentials: async () =>
      (
        await run((db) => db.query(`SELECT name, record FROM ${CREDENTIALS_TABLE} ORDER BY name`)).catch((e) => {
          if (noTable(e)) return [];
          throw e;
        })
      ).flatMap((r) => parseSealed(String(r.record), String(r.name)) ?? []),
    putCredential: (sealed) =>
      run(async (db) => {
        const record = JSON.stringify(sealed);
        const upsert = () =>
          postgres
            ? db.query(
                `INSERT INTO ${CREDENTIALS_TABLE} (name, record) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET record = EXCLUDED.record`,
                [sealed.name, record],
              )
            : db.query(
                `INSERT INTO ${CREDENTIALS_TABLE} (name, record) VALUES (?, ?) ON DUPLICATE KEY UPDATE record = ?`,
                [sealed.name, record, record],
              );
        try {
          await upsert();
        } catch (e) {
          if (!noTable(e)) throw e;
          await createCredentials(db);
          await upsert();
        }
      }),
    removeCredential: (name) =>
      run(async (db) => {
        try {
          await db.query(`DELETE FROM ${CREDENTIALS_TABLE} WHERE name = ${p(1)}`, [name]);
        } catch (e) {
          if (!noTable(e)) throw e;
        }
      }),
    create: () =>
      run(async (db) => {
        await db.query(
          `CREATE TABLE IF NOT EXISTS ${SETTINGS_TABLE} (revision INTEGER NOT NULL PRIMARY KEY, saved_at VARCHAR(30) NOT NULL, message VARCHAR(500) NOT NULL, settings ${text} NOT NULL, rules ${text})${tail}`,
        );
        await createCredentials(db);
      }),
    latest: async () =>
      row((await select(`SELECT ${columns} FROM ${SETTINGS_TABLE} ORDER BY revision DESC LIMIT 1`))[0]),
    at: async (revision) =>
      row((await select(`SELECT ${columns} FROM ${SETTINGS_TABLE} WHERE revision = ${p(1)}`, [revision]))[0]),
    append: (r) =>
      run(async (db) => {
        try {
          // The primary key decides between two writers of the same number.
          await db.query(`INSERT INTO ${SETTINGS_TABLE} (${columns}) VALUES (${[1, 2, 3, 4, 5].map(p).join(', ')})`, [
            r.revision,
            r.date,
            r.message,
            r.settings,
            r.rules,
          ]);
          return true;
        } catch (e) {
          const code = (e as { code?: string }).code;
          if (code === '23505' || code === 'ER_DUP_ENTRY') return false;
          throw e;
        }
      }),
    list: async (limit) =>
      (
        await select(
          `SELECT revision, saved_at, message FROM ${SETTINGS_TABLE} ORDER BY revision DESC LIMIT ${Math.trunc(limit)}`,
        )
      ).map((r) => ({ revision: Number(r.revision), date: String(r.saved_at), message: String(r.message) })),
  };
}

interface Document {
  _id: number;
  date: string;
  message: string;
  settings: string;
  rules: string | null;
}

function mongoLog(c: Connection): Backend {
  const run = async <T>(
    work: (rows: import('mongodb').Collection<Document>, db: import('mongodb').Db) => Promise<T>,
  ): Promise<T> => {
    const client = await mongoClient(c);
    const db = client.db(c.database);
    try {
      return await work(db.collection<Document>(SETTINGS_TABLE), db);
    } finally {
      await client.close().catch(() => {
        /* as above */
      });
    }
  };
  const row = (d: Document | null): Row | null =>
    d && { revision: d._id, date: d.date, message: d.message, settings: d.settings, rules: d.rules };
  const shelf = <T>(
    work: (rows: import('mongodb').Collection<{ _id: string; record: string }>) => Promise<T>,
  ): Promise<T> => run((_, db) => work(db.collection<{ _id: string; record: string }>(CREDENTIALS_TABLE)));
  return {
    credentials: () =>
      shelf(async (rows) =>
        (await rows.find({}, { sort: { _id: 1 } }).toArray()).flatMap((d) => parseSealed(d.record, d._id) ?? []),
      ),
    putCredential: (sealed) =>
      shelf(async (rows) => {
        await rows.replaceOne({ _id: sealed.name }, { record: JSON.stringify(sealed) }, { upsert: true });
      }),
    removeCredential: (name) =>
      shelf(async (rows) => {
        await rows.deleteOne({ _id: name });
      }),
    create: () =>
      run(async (_, db) => {
        if (!(await db.listCollections({ name: SETTINGS_TABLE }, { nameOnly: true }).toArray()).length)
          await db.createCollection(SETTINGS_TABLE);
      }),
    latest: () => run(async (rows) => row(await rows.findOne({}, { sort: { _id: -1 } }))),
    at: (revision) => run(async (rows) => row(await rows.findOne({ _id: revision }))),
    append: (r) =>
      run(async (rows) => {
        try {
          // The identifier of a document is unique: it decides between two writers of the same number.
          await rows.insertOne({
            _id: r.revision,
            date: r.date,
            message: r.message,
            settings: r.settings,
            rules: r.rules,
          });
          return true;
        } catch (e) {
          if ((e as { code?: number }).code === 11000) return false;
          throw e;
        }
      }),
    list: (limit) =>
      run(async (rows) =>
        (await rows.find({}, { sort: { _id: -1 }, limit, projection: { settings: 0, rules: 0 } }).toArray()).map(
          (d) => ({ revision: d._id, date: d.date, message: d.message }),
        ),
      ),
  };
}
