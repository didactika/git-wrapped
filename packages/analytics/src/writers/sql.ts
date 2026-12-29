import { counts, MAX_LENGTH, TABLE_NAMES, TABLES, type ColumnType, type Counts, type Model, type TableName, type Value } from '../schema';
import { batches, migrate, notOurs, type Writer } from './common';

/** Lo mínimo que se usa de un controlador de SQL: una conexión, con parámetros siempre aparte de la orden. */
export interface SqlClient {
  query(sql: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
  end(): Promise<void>;
}

export interface Dialect {
  type(t: ColumnType): string;
  placeholder(n: number): string;
  tableOptions: string;
  /** Los índices van dentro de CREATE TABLE (MySQL) o aparte (PostgreSQL). */
  inlineIndexes: boolean;
  lock(client: SqlClient, instance: string): Promise<void>;
  unlock(client: SqlClient, instance: string): Promise<void>;
  /** Tablas con el prefijo que existen en la base de datos conectada. */
  existing: string;
}

const table = (t: TableName | 'schema') => `gw_${t}`;
const columnsOf = (t: TableName) => ['instance_id', ...TABLES[t].columns.map((c) => c.name)];
const keyOf = (t: TableName) => ['instance_id', ...TABLES[t].key];

/** Las órdenes que crean una tabla. Solo contienen nombres de `schema.ts`. */
export function ddl(d: Dialect, t: TableName): string[] {
  const spec = TABLES[t];
  const lines = [
    `instance_id ${d.type('id')} NOT NULL`,
    ...spec.columns.map((c) => `${c.name} ${d.type(c.type)}${c.optional ? '' : ' NOT NULL'}`),
    `PRIMARY KEY (${keyOf(t).join(', ')})`,
    ...(t === 'instance' ? [] : [`FOREIGN KEY (instance_id) REFERENCES ${table('instance')} (instance_id)`]),
    ...(spec.refs ?? []).map((r) => `FOREIGN KEY (instance_id, ${r.columns.join(', ')}) REFERENCES ${table(r.table)} (instance_id, ${r.to.join(', ')})`),
  ];
  const indexes = (spec.indexes ?? []).map((cols) => ({ name: `${table(t)}_${cols.join('_')}`, cols: ['instance_id', ...cols].join(', ') }));
  if (d.inlineIndexes) lines.push(...indexes.map((i) => `KEY ${i.name} (${i.cols})`));
  return [
    `CREATE TABLE IF NOT EXISTS ${table(t)} (\n  ${lines.join(',\n  ')}\n)${d.tableOptions}`,
    ...(d.inlineIndexes ? [] : indexes.map((i) => `CREATE INDEX IF NOT EXISTS ${i.name} ON ${table(t)} (${i.cols})`)),
  ];
}

export function insert(d: Dialect, t: TableName, rows: number): string {
  const cols = columnsOf(t);
  let n = 0;
  const tuples = Array.from({ length: rows }, () => `(${cols.map(() => d.placeholder(++n)).join(', ')})`);
  return `INSERT INTO ${table(t)} (${cols.join(', ')}) VALUES ${tuples.join(', ')}`;
}

export class SqlWriter implements Writer {
  constructor(private client: SqlClient, private dialect: Dialect) {}

  private async migrate(): Promise<void> {
    const q = this.client.query.bind(this.client);
    const found = (await q(this.dialect.existing)).map((r) => String(r.name));
    if (!found.includes(table('schema')) && found.some((n) => TABLE_NAMES.some((t) => table(t) === n))) throw notOurs('tablas «gw_…»');
    await q(`CREATE TABLE IF NOT EXISTS ${table('schema')} (id ${this.dialect.type('int')} PRIMARY KEY, version ${this.dialect.type('int')} NOT NULL)`);
    const [row] = await q(`SELECT version FROM ${table('schema')} WHERE id = 1`);
    if (!row) await q(`INSERT INTO ${table('schema')} (id, version) VALUES (1, 0)`);
    await migrate(Number(row?.version ?? 0), [async () => {
      for (const t of TABLE_NAMES) for (const sql of ddl(this.dialect, t)) await q(sql);
    }], async (v) => { await q(`UPDATE ${table('schema')} SET version = ${this.dialect.placeholder(1)} WHERE id = 1`, [v]); });
  }

  /** Una sola transacción: se sustituyen las filas de la instancia. Quien lee ve el estado anterior o el nuevo, nunca uno a medias. */
  async write(model: Model): Promise<Counts> {
    const { client, dialect } = this;
    await dialect.lock(client, model.instance);
    try {
      await this.migrate();
      await client.query('BEGIN');
      try {
        for (const t of [...TABLE_NAMES].reverse()) await client.query(`DELETE FROM ${table(t)} WHERE instance_id = ${dialect.placeholder(1)}`, [model.instance]);
        for (const t of TABLE_NAMES) {
          for (const batch of batches(model.rows[t])) {
            const params: Value[] = batch.flatMap((r) => [model.instance, ...TABLES[t].columns.map((c) => r[c.name] ?? null)]);
            await client.query(insert(dialect, t, batch.length), params);
          }
        }
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK').catch(() => { /* la conexión puede haberse perdido: el servidor deshace la transacción */ });
        throw e;
      }
    } finally {
      await dialect.unlock(client, model.instance).catch(() => { /* se libera al cerrar la conexión */ });
    }
    return counts(model);
  }

  close(): Promise<void> { return this.client.end(); }
}

export const textType = (t: ColumnType, varchar: (n: number) => string): string | null => (t === 'id' || t === 'name' || t === 'short' || t === 'hash' ? varchar(MAX_LENGTH[t]) : null);
