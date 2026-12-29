import mysql from 'mysql2/promise';
import type { Connection } from '../connection';
import { SqlWriter, textType, type Dialect, type SqlClient } from './sql';

export const mysqlDialect: Dialect = {
  type: (t) => textType(t, (n) => `VARCHAR(${n})`) ?? { int: 'INT', num: 'DOUBLE', bool: 'BOOLEAN', time: 'DATETIME(3)', text: 'MEDIUMTEXT' }[t as 'int'],
  placeholder: () => '?',
  // Comparación binaria y sin relleno: «Web» y «web», o «a» y «a », son repositorios distintos, como en el sitio.
  tableOptions: ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin',
  inlineIndexes: true,
  lock: async (c) => {
    const [r] = await c.query("SELECT GET_LOCK(CONCAT('git-wrapped:', DATABASE()), 60) AS ok");
    if (Number(r?.ok) !== 1) throw new Error('Otra exportación a esta base de datos sigue en marcha.');
  },
  unlock: async (c) => { await c.query("SELECT RELEASE_LOCK(CONCAT('git-wrapped:', DATABASE()))"); },
  existing: "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE 'gw\\_%'",
};

export async function mysqlClient(c: Connection): Promise<SqlClient> {
  const connection = await mysql.createConnection({
    host: c.host, port: c.port ?? 3306, user: c.user, password: c.password, database: c.database,
    ssl: c.tls ? { rejectUnauthorized: true, verifyIdentity: true, minVersion: 'TLSv1.2' } : undefined,
    // Sin TLS (solo en el propio equipo o en un servidor permitido), MySQL 8 pide cifrar la contraseña con la clave pública del servidor.
    allowPublicKeyRetrieval: !c.tls,
    charset: 'utf8mb4', timezone: 'Z', connectTimeout: 15000, multipleStatements: false,
    // El servidor no puede pedir archivos de este equipo (LOAD DATA LOCAL).
    flags: ['-LOCAL_FILES'],
  });
  connection.on('error', () => { /* la siguiente orden falla con el motivo */ });
  return {
    query: async (sql, params) => (await connection.query(sql, params))[0] as Record<string, unknown>[],
    end: () => connection.end().catch(() => connection.destroy()),
  };
}

export const mysqlWriter = async (c: Connection) => new SqlWriter(await mysqlClient(c), mysqlDialect);
