/**
 * The neutral model: one table per entity, with its columns, key and references. The SQL tables, the MongoDB collections and
 * validator and the properties of the Neo4j nodes come from here. All names are constants of the code, never data.
 */
export type ColumnType = 'id' | 'name' | 'short' | 'hash' | 'int' | 'num' | 'bool' | 'time' | 'text';

export interface Column {
  name: string;
  type: ColumnType;
  optional?: boolean;
}

export type Value = string | number | boolean | Date | null;
export type Row = Record<string, Value>;
