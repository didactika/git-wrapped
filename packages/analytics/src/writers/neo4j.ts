import neo4j from 'neo4j-driver';
import type { Connection } from '../connection/connection.types';
import { counts, TABLES } from '../model/schema';
import type { Column, Value } from '../model/schema.types';
import type { Model } from '../model/schema';
import type { Counts } from '../model/schema';
import { graph, NODE_LABELS, REL_TYPES, type GraphRel, type NodeTable, type RelType } from './graph';
import { batches, migrate, notOurs } from './common';
import type { Writer } from './common.types';

/** The minimum used of the driver: each statement is a transaction and data always go as parameters. */
export interface CypherSession {
  run(query: string, params?: Record<string, unknown>): Promise<Record<string, unknown>[]>;
  close(): Promise<void>;
}

/** Every node of the tool carries this label besides its own: a node without it is never touched. */
const BASE = 'GitWrapped';

/** The conversion of each column: the driver sends numbers as decimals and dates as text. */
function assignment(c: Column): string | null {
  if (c.type === 'int') return `n.${c.name} = toInteger(row.props.${c.name})`;
  if (c.type === 'time') return `n.${c.name} = datetime(row.props.${c.name})`;
  return null;
}

export function nodeQuery(t: NodeTable): string {
  const typed = TABLES[t].columns.map(assignment).filter(Boolean);
  return `UNWIND $rows AS row MERGE (n:${BASE} {uid: row.uid}) SET n = row.props, n:${NODE_LABELS[t]}, n.uid = row.uid, n.instance = $instance${typed.map((a) => `, ${a}`).join('')}`;
}

const REL_SET: Partial<Record<RelType, string>> = {
  WRITTEN_IN: 'r.lines = toInteger(row.props.lines)',
  USES: 'r.lines = toInteger(row.props.lines)',
  REVIEWED: 'r.reviews = toInteger(row.props.reviews)',
  CONTRIBUTED_TO:
    'r.commits = toInteger(row.props.commits), r.additions = toInteger(row.props.additions), r.deletions = toInteger(row.props.deletions), r.first = datetime(row.props.first), r.last = datetime(row.props.last)',
};

export function relQuery(type: RelType): string {
  const set = REL_SET[type];
  return `UNWIND $rows AS row MATCH (a:${BASE} {uid: row.from}) MATCH (b:${BASE} {uid: row.to}) MERGE (a)-[r:${type} {instance: $instance}]->(b)${set ? ` SET ${set}` : ''}`;
}

const plain = (props: Record<string, Value>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(props).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]));

export class Neo4jWriter implements Writer {
  constructor(
    private session: CypherSession,
    private end: () => Promise<void> = async () => {},
  ) {}

  private async migrate(): Promise<void> {
    const q = this.session.run.bind(this.session);
    const [schema] = await q('MATCH (s:GitWrappedSchema {name: $name}) RETURN s.version AS version', {
      name: 'schema',
    });
    if (!schema) {
      const [other] = await q(`MATCH (n:${BASE}) RETURN count(n) AS n`);
      if (Number(other?.n ?? 0)) throw notOurs('nodes “GitWrapped”');
      await q('MERGE (s:GitWrappedSchema {name: $name}) ON CREATE SET s.version = 0', { name: 'schema' });
    }
    await migrate(
      Number(schema?.version ?? 0),
      [
        async () => {
          await q(`CREATE CONSTRAINT gw_uid IF NOT EXISTS FOR (n:${BASE}) REQUIRE n.uid IS UNIQUE`);
          await q(`CREATE INDEX gw_instance IF NOT EXISTS FOR (n:${BASE}) ON (n.instance)`);
          await q('CALL db.awaitIndexes(120)');
        },
      ],
      async (version) => {
        await q('MATCH (s:GitWrappedSchema {name: $name}) SET s.version = toInteger($version)', {
          name: 'schema',
          version,
        });
      },
    );
  }

  /**
   * Writes in batches: first it creates or updates nodes and relationships and then deletes what is gone. A single transaction does not fit in
   * memory on large instances; if interrupted, the next run completes the state.
   */
  async write(model: Model): Promise<Counts> {
    await this.migrate();
    const { nodes, rels } = graph(model);
    const instance = model.instance;
    const run = this.session.run.bind(this.session);
    for (const t of Object.keys(NODE_LABELS) as NodeTable[]) {
      for (const batch of batches(nodes.filter((n) => n.table === t))) {
        await run(nodeQuery(t), { instance, rows: batch.map((n) => ({ uid: n.uid, props: plain(n.props) })) });
      }
    }
    for (const type of REL_TYPES) {
      for (const batch of batches(rels.filter((r) => r.type === type))) {
        await run(relQuery(type), {
          instance,
          rows: batch.map((r: GraphRel) => ({ from: r.from, to: r.to, props: plain(r.props) })),
        });
      }
    }
    // Own relationships that no longer apply (for example, a commit that moves to another person).
    const wanted = new Set(rels.map((r) => `${r.type} ${r.from} ${r.to}`));
    const found = await run(
      `MATCH (a:${BASE} {instance: $instance})-[r {instance: $instance}]->(b:${BASE}) RETURN elementId(r) AS id, type(r) AS type, a.uid AS from, b.uid AS to`,
      { instance },
    );
    const staleRels = found.filter((r) => !wanted.has(`${r.type} ${r.from} ${r.to}`)).map((r) => r.id);
    for (const ids of batches(staleRels)) await run('MATCH ()-[r]->() WHERE elementId(r) IN $ids DELETE r', { ids });
    const keep = new Set(nodes.map((n) => n.uid));
    const staleNodes = (await run(`MATCH (n:${BASE} {instance: $instance}) RETURN n.uid AS uid`, { instance }))
      .map((r) => String(r.uid))
      .filter((u) => !keep.has(u));
    for (const uids of batches(staleNodes))
      await run(`MATCH (n:${BASE} {instance: $instance}) WHERE n.uid IN $uids DETACH DELETE n`, { instance, uids });
    return counts(model);
  }

  async close(): Promise<void> {
    await this.session.close().catch(() => {});
    await this.end();
  }
}

export async function neo4jSession(c: Connection): Promise<{ session: CypherSession; end: () => Promise<void> }> {
  const encrypted = /^[a-z0-9]+\+s/i.test(c.url);
  const driver = neo4j.driver(c.url, neo4j.auth.basic(c.user ?? 'neo4j', c.password ?? ''), {
    ...(encrypted
      ? {}
      : c.tls
        ? { encrypted: 'ENCRYPTION_ON', trust: 'TRUST_SYSTEM_CA_SIGNED_CERTIFICATES' }
        : { encrypted: 'ENCRYPTION_OFF' }),
    connectionTimeout: 15000,
    maxTransactionRetryTime: 15000,
    userAgent: 'git-wrapped',
    disableLosslessIntegers: true,
  });
  try {
    await driver.verifyConnectivity({ database: c.database });
  } catch (e) {
    await driver.close();
    throw e;
  }
  const session = driver.session(c.database ? { database: c.database } : {});
  const wrapped: CypherSession = {
    // Managed transactions: the driver repeats those that fail because of a passing conflict. Schema ones go apart.
    run: async (query, params) => {
      const schema = /^(CREATE (CONSTRAINT|INDEX)|CALL db\.)/.test(query);
      const result = schema
        ? await session.run(query, params)
        : await session.executeWrite((tx) => tx.run(query, params));
      return result.records.map((r) => r.toObject());
    },
    close: () => session.close(),
  };
  return { session: wrapped, end: () => driver.close() };
}

export async function neo4jWriter(c: Connection): Promise<Writer> {
  const { session, end } = await neo4jSession(c);
  return new Neo4jWriter(session, end);
}
