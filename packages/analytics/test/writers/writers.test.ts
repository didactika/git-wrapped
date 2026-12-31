import { describe, expect, it } from 'vitest';
import { buildModel, TABLE_NAMES } from '../../src/index';
import { graph, REL_TYPES } from '../../src/writers/graph';
import { COLLECTIONS, documents, MongoWriter, validator } from '../../src/writers/mongodb';
import { mysqlDialect } from '../../src/writers/mysql';
import { Neo4jWriter, nodeQuery, relQuery } from '../../src/writers/neo4j';
import { postgresDialect } from '../../src/writers/postgresql';
import { ddl, SqlWriter } from '../../src/writers/sql';
import type { Dialect } from '../../src/writers/sql.types';
import { config, hostilePeople, NOW, assemble, syntheticDataset } from '../fixture';

const hostile = buildModel({
  cfg: config(),
  assembled: hostilePeople(),
  instance: 'i',
  commitMessages: true,
  now: NOW,
});
const synthetic = buildModel({
  cfg: config(),
  assembled: assemble(syntheticDataset(), config()),
  instance: 'i',
  commitMessages: false,
  now: NOW,
});
/** Pieces of the hostile texts that cannot appear in any statement. */
const MARKS = ['DROP TABLE', 'DETACH DELETE n //', '$where', 'emoji', 'xxxxxxxxxx', 'surrogate'];
const clean = (statements: string[]) => {
  for (const s of statements) for (const m of MARKS) expect(s).not.toContain(m);
};

function fakeSql(failAt?: RegExp) {
  const log: { sql: string; params?: unknown[] }[] = [];
  return {
    log,
    query: async (sql: string, params?: unknown[]) => {
      log.push({ sql, params });
      if (failAt?.test(sql)) throw new Error('boom');
      return sql.startsWith('SELECT GET_LOCK') ? [{ ok: 1 }] : [];
    },
    end: async () => {},
  };
}

describe.each([
  ['postgresql', postgresDialect],
  ['mysql', mysqlDialect],
] as [string, Dialect][])('escritor SQL: %s', (_name, dialect) => {
  it('creates the tables and writes in a transaction, with the data always as parameters', async () => {
    const client = fakeSql();
    await new SqlWriter(client, dialect).write(hostile);
    const sql = client.log.map((l) => l.sql);
    clean(sql);
    for (const t of TABLE_NAMES)
      expect(sql.some((s) => s.startsWith(`CREATE TABLE IF NOT EXISTS gw_${t} `))).toBe(true);
    const begin = sql.indexOf('BEGIN');
    const commit = sql.indexOf('COMMIT');
    expect(begin).toBeGreaterThan(0);
    const inside = sql.slice(begin + 1, commit);
    expect(inside.every((s) => /^(DELETE FROM gw_\w+ WHERE instance_id = |INSERT INTO gw_\w+ )/.test(s))).toBe(true);
    expect(client.log.filter((l) => l.sql.startsWith('DELETE')).every((l) => l.params?.[0] === 'i')).toBe(true);
    expect(client.log.some((l) => l.params?.some((p) => typeof p === 'string' && p.includes('DROP TABLE')))).toBe(true);
  });

  it('rolls the transaction back and releases the lock if something fails', async () => {
    const client = fakeSql(/^INSERT INTO gw_commit /);
    await expect(new SqlWriter(client, dialect).write(hostile)).rejects.toThrow('boom');
    const sql = client.log.map((l) => l.sql);
    expect(sql).toContain('ROLLBACK');
    expect(sql).not.toContain('COMMIT');
    expect(sql.at(-1)).toMatch(/unlock|RELEASE_LOCK/);
  });

  it('does not touch foreign “gw_” tables or a later schema', async () => {
    const foreign = {
      ...fakeSql(),
      query: async (s: string) =>
        s.includes('information_schema') ? [{ name: 'gw_person' }] : s.startsWith('SELECT GET_LOCK') ? [{ ok: 1 }] : [],
    };
    await expect(new SqlWriter(foreign, dialect).write(hostile)).rejects.toThrow(
      /no record that git-wrapped created them/,
    );
    const newer = {
      ...fakeSql(),
      query: async (s: string) =>
        s.startsWith('SELECT version') ? [{ version: 99 }] : s.startsWith('SELECT GET_LOCK') ? [{ ok: 1 }] : [],
    };
    await expect(new SqlWriter(newer, dialect).write(hostile)).rejects.toThrow(/later than the one/);
  });

  it('sets primary and foreign keys', () => {
    expect(ddl(dialect, 'commit')[0]).toContain('PRIMARY KEY (instance_id, repository, sha)');
    expect(ddl(dialect, 'review')[0]).toContain(
      'FOREIGN KEY (instance_id, repository, pull_request_number) REFERENCES gw_pull_request (instance_id, repository, number)',
    );
  });
});

describe('MongoDB writer', () => {
  it('generates documents that meet the validator, with the languages inside', () => {
    for (const t of COLLECTIONS) {
      const schema = validator(t).$jsonSchema as { required: string[]; properties: Record<string, unknown> };
      for (const d of documents(synthetic, t)) expect(Object.keys(d).sort()).toEqual([...schema.required].sort());
      expect(new Set(documents(synthetic, t).map((d) => d._id)).size).toBe(synthetic.rows[t].length);
    }
    expect((documents(synthetic, 'repository')[0]!.languages as unknown[]).length).toBeGreaterThan(0);
  });

  it('deletes only what is left over of its instance and replaces the rest', async () => {
    const calls: [string, string, unknown][] = [];
    const db = {
      listCollections: () => ({ toArray: async () => [] }),
      createCollection: async (name: string) => {
        calls.push([name, 'create', null]);
      },
      collection: (name: string) => ({
        findOne: async () => null,
        updateOne: async () => {},
        createIndex: async () => {},
        find: (filter: unknown) => {
          calls.push([name, 'find', filter]);
          return (async function* () {
            yield { _id: 'old' };
          })();
        },
        deleteMany: async (filter: unknown) => {
          calls.push([name, 'delete', filter]);
        },
        bulkWrite: async (ops: unknown) => {
          calls.push([name, 'write', ops]);
        },
      }),
    };
    await new MongoWriter(db as never, async () => {}).write(hostile);
    for (const [, kind, arg] of calls) {
      if (kind === 'delete') expect(arg).toEqual({ instance: 'i', _id: { $in: ['old'] } });
      if (kind === 'find') expect(arg).toEqual({ instance: 'i' });
      if (kind === 'write')
        for (const op of arg as {
          replaceOne: { filter: { instance: string; _id: string }; replacement: { _id: string } };
        }[]) {
          expect(op.replaceOne.filter).toEqual({ instance: 'i', _id: op.replaceOne.replacement._id });
        }
    }
    expect(calls.filter(([, k]) => k === 'create')).toHaveLength(COLLECTIONS.length);
  });
});

describe('Neo4j writer', () => {
  it('derives who works on what, who reviews whom and the languages of each repository', () => {
    const { nodes, rels } = graph(synthetic);
    const uids = new Set(nodes.map((n) => n.uid));
    expect(uids.size).toBe(nodes.length);
    expect(rels.every((r) => uids.has(r.from) && uids.has(r.to))).toBe(true);
    for (const type of REL_TYPES)
      expect(
        rels.some((r) => r.type === type),
        type,
      ).toBe(true);
    const total = (type: string, prop: string) =>
      rels.filter((r) => r.type === type).reduce((t, r) => t + (r.props[prop] as number), 0);
    expect(total('CONTRIBUTED_TO', 'commits')).toBe(synthetic.rows.commit.filter((c) => !c.is_merge).length);
    expect(total('USES', 'lines')).toBe(
      synthetic.rows.commit_language.reduce((t, r) => t + (r.line_count as number), 0),
    );
    expect(total('REVIEWED', 'reviews')).toBe(
      synthetic.rows.review.filter((r) => r.author_id && r.author_id !== r.reviewer_id).length,
    );
  });

  it('sends the data as parameters and only deletes marked nodes of its instance', async () => {
    const log: { query: string; params?: Record<string, unknown> }[] = [];
    const session = {
      run: async (query: string, params?: Record<string, unknown>) => {
        log.push({ query, params });
        return query.includes('RETURN n.uid AS uid') ? [{ uid: 'old' }] : [];
      },
      close: async () => {},
    };
    await new Neo4jWriter(session).write(hostile);
    clean(log.map((l) => l.query));
    for (const l of log.filter((x) => /DELETE/.test(x.query)))
      expect(l.query).toMatch(/GitWrapped \{instance: \$instance\}|elementId\(r\) IN \$ids/);
    expect(log.at(-1)!.params).toEqual({ instance: 'i', uids: ['old'] });
    expect(nodeQuery('commit')).toContain('n.committed_at = datetime(row.props.committed_at)');
    expect(relQuery('IN')).toContain('MERGE (a)-[r:IN {instance: $instance}]->(b)');
  });
});
