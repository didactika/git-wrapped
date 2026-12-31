import mysql from 'mysql2/promise';
import type { Connection } from '../connection/connection.types';
import { SqlWriter, textType } from './sql';
import type { Dialect, SqlClient } from './sql.types';

export const mysqlDialect: Dialect = {
  type: (t) =>
    textType(t, (n) => `VARCHAR(${n})`) ??
    { int: 'INT', num: 'DOUBLE', bool: 'BOOLEAN', time: 'DATETIME(3)', text: 'MEDIUMTEXT' }[t as 'int'],
  placeholder: () => '?',
  // Binary comparison without padding: “Web” and “web”, or “a” and “a ”, are different repositories, as on the site.
  tableOptions: ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin',
  inlineIndexes: true,
  lock: async (c) => {
    const [r] = await c.query("SELECT GET_LOCK(CONCAT('git-wrapped:', DATABASE()), 60) AS ok");
    if (Number(r?.ok) !== 1) throw new Error('Another export to this database is still running.');
  },
  unlock: async (c) => {
    await c.query("SELECT RELEASE_LOCK(CONCAT('git-wrapped:', DATABASE()))");
  },
  existing:
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE 'gw\\_%'",
};

export async function mysqlClient(c: Connection): Promise<SqlClient> {
  const connection = await mysql.createConnection({
    host: c.host,
    port: c.port ?? 3306,
    user: c.user,
    password: c.password,
    database: c.database,
    ssl: c.tls ? { rejectUnauthorized: true, verifyIdentity: true, minVersion: 'TLSv1.2' } : undefined,
    // Without TLS (only on this machine or on an allowed server), MySQL 8 asks to encrypt the password with the public key of the server.
    allowPublicKeyRetrieval: !c.tls,
    charset: 'utf8mb4',
    timezone: 'Z',
    connectTimeout: 15000,
    multipleStatements: false,
    // The server cannot ask for files of this machine (LOAD DATA LOCAL).
    flags: ['-LOCAL_FILES'],
  });
  connection.on('error', () => {
    /* the next statement fails with the reason */
  });
  return {
    query: async (sql, params) => (await connection.query(sql, params))[0] as Record<string, unknown>[],
    end: () => connection.end().catch(() => connection.destroy()),
  };
}

export const mysqlWriter = async (c: Connection) => new SqlWriter(await mysqlClient(c), mysqlDialect);
