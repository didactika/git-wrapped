import { MongoClient, type Db } from 'mongodb';
import type { Connection } from '../connection/connection.types';
import { counts, TABLES, type TableName } from '../model/schema';
import type { ColumnType, Row } from '../model/schema.types';
import type { Model } from '../model/schema';
import type { Counts } from '../model/schema';
import { hash } from '../model/text';
import { batches, migrate, notOurs } from './common';
import type { Writer } from './common.types';

/** `commit_language` is not a collection: the languages go inside their commit and, added up, inside their repository. */
export const COLLECTIONS = [
  'instance',
  'person',
  'account',
  'repository',
  'language',
  'commit',
  'pull_request',
  'review',
  'issue',
  'pipeline',
  'period_stats',
] as const satisfies readonly TableName[];
type Collection = (typeof COLLECTIONS)[number];
export type MongoDocument = { _id: string; instance: string; [field: string]: unknown };

const collectionName = (t: Collection | 'schema') => `gw_${t}`;
const BSON: Record<ColumnType, string> = {
  id: 'string',
  name: 'string',
  short: 'string',
  hash: 'string',
  text: 'string',
  int: 'number',
  num: 'number',
  bool: 'bool',
  time: 'date',
};

/** The validator of each collection, generated from the same schema as the SQL tables. */
export function validator(t: Collection): Record<string, unknown> {
  const properties: Record<string, unknown> = { _id: { bsonType: 'string' }, instance: { bsonType: 'string' } };
  for (const c of TABLES[t].columns)
    properties[c.name] = { bsonType: c.optional ? [BSON[c.type], 'null'] : BSON[c.type] };
  if (t === 'commit' || t === 'repository') {
    properties.languages = {
      bsonType: 'array',
      items: {
        bsonType: 'object',
        required: ['language', 'line_count'],
        additionalProperties: false,
        properties: { language: { bsonType: 'string' }, line_count: { bsonType: 'number' } },
      },
    };
  }
  return {
    $jsonSchema: { bsonType: 'object', additionalProperties: false, required: Object.keys(properties), properties },
  };
}

export function documents(model: Model, t: Collection): MongoDocument[] {
  const perCommit = new Map<string, Map<string, number>>();
  const perRepository = new Map<string, Map<string, number>>();
  const add = (map: Map<string, Map<string, number>>, key: string, language: string, lines: number) => {
    const m = map.get(key) ?? new Map<string, number>();
    map.set(key, m.set(language, (m.get(language) ?? 0) + lines));
  };
  if (t === 'commit' || t === 'repository') {
    for (const r of model.rows.commit_language) {
      add(perCommit, JSON.stringify([r.repository, r.sha]), r.language as string, r.line_count as number);
      add(perRepository, r.repository as string, r.language as string, r.line_count as number);
    }
  }
  const list = (m?: Map<string, number>) =>
    [...(m ?? [])]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .map(([language, line_count]) => ({ language, line_count }));
  return model.rows[t].map((row) => ({
    _id: hash(model.instance, t, ...TABLES[t].key.map((k) => row[k] as string | number)),
    instance: model.instance,
    ...row,
    ...(t === 'commit' ? { languages: list(perCommit.get(JSON.stringify([row.repository, row.sha]))) } : {}),
    ...(t === 'repository' ? { languages: list(perRepository.get(row.name as string)) } : {}),
  }));
}

export class MongoWriter implements Writer {
  constructor(
    private db: Db,
    private end: () => Promise<void>,
  ) {}

  private async migrate(): Promise<void> {
    const existing = new Set((await this.db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
    const schema = this.db.collection<{ _id: string; version: number }>(collectionName('schema'));
    if (!existing.has(collectionName('schema')) && COLLECTIONS.some((t) => existing.has(collectionName(t))))
      throw notOurs('collections “gw_…”');
    const current = (await schema.findOne({ _id: 'schema' }))?.version ?? 0;
    if (!current) await schema.updateOne({ _id: 'schema' }, { $set: { version: 0 } }, { upsert: true });
    await migrate(
      current,
      [
        async () => {
          for (const t of COLLECTIONS) {
            const name = collectionName(t);
            // The collection and its validator are created together, so one that exists has it. The “readWrite” role is enough.
            if (!existing.has(name)) await this.db.createCollection(name, { validator: validator(t) });
            const c = this.db.collection(name);
            await c.createIndex({ instance: 1 });
            if (TABLES[t].key.length)
              await c.createIndex(Object.fromEntries(['instance', ...TABLES[t].key].map((k) => [k, 1])), {
                unique: true,
              });
            for (const cols of TABLES[t].indexes ?? [])
              await c.createIndex(Object.fromEntries(['instance', ...cols].map((k) => [k, 1])));
          }
        },
      ],
      async (version) => {
        await schema.updateOne({ _id: 'schema' }, { $set: { version } }, { upsert: true });
      },
    );
  }

  /**
   * Every document has a stable key: what changes is replaced and then what is gone is deleted. It uses no transactions,
   * which require a replica set: if interrupted, the next run completes the state.
   */
  async write(model: Model): Promise<Counts> {
    await this.migrate();
    const desired = COLLECTIONS.map((t) => ({ t, docs: documents(model, t) }));
    for (const { t, docs } of desired) {
      const c = this.db.collection<MongoDocument>(collectionName(t));
      // Those that are gone leave first: they could hold the key of a unique index that a new document needs.
      const keep = new Set(docs.map((d) => d._id));
      const stale: string[] = [];
      for await (const d of c.find({ instance: model.instance }, { projection: { _id: 1 } }))
        if (!keep.has(d._id)) stale.push(d._id);
      for (const ids of batches(stale)) await c.deleteMany({ instance: model.instance, _id: { $in: ids } });
      for (const batch of batches(docs)) {
        await c.bulkWrite(
          batch.map((d) => ({
            replaceOne: { filter: { _id: d._id, instance: model.instance }, replacement: d, upsert: true },
          })),
          { ordered: false },
        );
      }
    }
    return counts(model);
  }

  close(): Promise<void> {
    return this.end();
  }
}

export async function mongoClient(c: Connection): Promise<MongoClient> {
  const asked = /[?&](tls|ssl)=/i.test(c.url);
  const client = new MongoClient(c.url, {
    ...(asked ? {} : { tls: c.tls }),
    ...(c.user ? { auth: { username: c.user, password: c.password ?? '' } } : {}),
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
    appName: 'git-wrapped',
    ignoreUndefined: false,
  });
  try {
    await client.connect();
  } catch (e) {
    await client.close().catch(() => {});
    throw e;
  }
  return client;
}

export async function mongoWriter(c: Connection): Promise<Writer> {
  const client = await mongoClient(c);
  return new MongoWriter(client.db(c.database), () => client.close());
}
