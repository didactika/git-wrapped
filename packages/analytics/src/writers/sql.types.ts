import type { ColumnType } from '../model/schema.types';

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
