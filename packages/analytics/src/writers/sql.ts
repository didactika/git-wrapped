import { counts, MAX_LENGTH, TABLE_NAMES, TABLES, type ColumnType, type Counts, type Model, type TableName, type Value } from '../model/schema';
import { batches, migrate, notOurs, type Writer } from './common';

/** The minimum used of an SQL driver: one connection, with parameters always apart from the statement. */
export interface SqlClient {
  query(sql: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
  end(): Promise<void>;
}

export interface Dialect {
  type(t: ColumnType): string;
  placeholder(n: number): string;
  tableOptions: string;
  /** Indexes go inside CREATE TABLE (MySQL) or apart (PostgreSQL). */
  inlineIndexes: boolean;
  lock(client: SqlClient, instance: string): Promise<void>;
  unlock(client: SqlClient, instance: string): Promise<void>;
  /** Tables with the prefix that exist in the connected database. */
  existing: string;
}

const table = (t: TableName | 'schema') => `gw_${t}`;
const columnsOf = (t: TableName) => ['instance_id', ...TABLES[t].columns.map((c) => c.name)];
const keyOf = (t: TableName) => ['instance_id', ...TABLES[t].key];

/** The statements that create a table. They hold only names from `schema.ts`. */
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
    if (!found.includes(table('schema')) && found.some((n) => TABLE_NAMES.some((t) => table(t) === n))) throw notOurs('tables “gw_…”');
    await q(`CREATE TABLE IF NOT EXISTS ${table('schema')} (id ${this.dialect.type('int')} PRIMARY KEY, version ${this.dialect.type('int')} NOT NULL)`);
    const [row] = await q(`SELECT version FROM ${table('schema')} WHERE id = 1`);
    if (!row) await q(`INSERT INTO ${table('schema')} (id, version) VALUES (1, 0)`);
    await migrate(Number(row?.version ?? 0), [async () => {
      for (const t of TABLE_NAMES) for (const sql of ddl(this.dialect, t)) await q(sql);
    }], async (v) => { await q(`UPDATE ${table('schema')} SET version = ${this.dialect.placeholder(1)} WHERE id = 1`, [v]); });
  }

  /** A single transaction: the rows of the instance are replaced. A reader sees the previous state or the new one, never a half one. */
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
        await client.query('ROLLBACK').catch(() => { /* the connection may have been lost: the server rolls the transaction back */ });
        throw e;
      }
    } finally {
      await dialect.unlock(client, model.instance).catch(() => { /* released when the connection closes */ });
    }
    return counts(model);
  }

  close(): Promise<void> { return this.client.end(); }
}

export const textType = (t: ColumnType, varchar: (n: number) => string): string | null => (t === 'id' || t === 'name' || t === 'short' || t === 'hash' ? varchar(MAX_LENGTH[t]) : null);
