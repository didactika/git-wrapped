/**
 * Against a real server, at `db` (see scripts/ci/analytics-integration.sh). Each run tests one engine, the one of GW_AN_ENGINE.
 * The database is disposable: it is emptied several times.
 */
import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { MongoClient } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AnalyticsSchema, type AnalyticsEngine } from '@git-wrapped/core';
import { saveDataset, type Dataset } from '../../cli/src/pipeline';
import { buildModel, parseConnection, runExport, TABLE_NAMES, type Model } from '../src/index';
import type { Writer } from '../src/writers/common.types';
import { MongoWriter } from '../src/writers/mongodb';
import { mysqlClient, mysqlDialect } from '../src/writers/mysql';
import { neo4jSession, Neo4jWriter } from '../src/writers/neo4j';
import { postgresClient, postgresDialect } from '../src/writers/postgresql';
import { SqlWriter } from '../src/writers/sql';
import type { SqlClient } from '../src/writers/sql.types';
import { assemble, config, HOSTILE, hostilePeople, NOW, syntheticDataset } from './fixture';

const engine = process.env.GW_AN_ENGINE as AnalyticsEngine | undefined;
const url = process.env.GW_AN_URL ?? '';
const user = process.env.GW_AN_USER ?? '';
const password = process.env.GW_AN_PASSWORD ?? '';
const env = { ANALYTICS_URL: url, ANALYTICS_USER: user, ANALYTICS_PASSWORD: password };
/** To prepare and check the database. The export uses the user with the documented minimum permissions. */
const adminUrl = process.env.GW_AN_ADMIN_URL || url;
const admin = {
  ANALYTICS_URL: adminUrl,
  ANALYTICS_USER: process.env.GW_AN_ADMIN_USER || user,
  ANALYTICS_PASSWORD: password,
};
const section = (instance: string, extra: Record<string, unknown> = {}) =>
  AnalyticsSchema.parse({ instance, allow_plaintext_to_hosts: ['db'], ...extra });
const cfg = config();

/** The data set, and the same with one person renamed, another removed and a repository left out of the filter. */
const full = syntheticDataset();
function changed(): Dataset {
  const d = syntheticDataset();
  d.events.delete('github:ana');
  d.names.set('github:luis', 'Luis Renombrado');
  for (const ev of d.events.values()) {
    for (const k of ['commits', 'pulls', 'reviews', 'issues', 'pipelines'] as const)
      ev[k] = (ev[k] as { repo: string }[]).filter((x) => x.repo !== 'web-admin') as never;
  }
  d.events.get('github:luis')!.commits[0]!.additions += 1000;
  return d;
}
const assembledOf = (d: Dataset) => assemble(d, config('exclude: [ana]'));
const people = (d: Dataset) => (d === full ? assemble(d, cfg) : assembledOf(d));
const modelOf = (d: Dataset, instance = 'demo'): Model =>
  buildModel({ cfg, assembled: people(d), instance, commitMessages: false, now: NOW });

const logs: string[] = [];
const load = async (d: Dataset, instance = 'demo', extra: Record<string, unknown> = {}) =>
  runExport({
    engine: engine!,
    section: section(instance, extra),
    cfg,
    env,
    load: async () => people(d),
    now: NOW,
    log: (l) => logs.push(l),
  });

/** Direct reading of the database, to check what was written. */
interface Probe {
  /** Everything the tool keeps of an instance, in a stable order. */
  dump(instance: string): Promise<string[]>;
  wipe(): Promise<void>;
  foreignCreate(): Promise<void>;
  foreignRead(): Promise<unknown>;
  /** A writer that is interrupted (losing the connection) at write number `after`. */
  failing(after: number): Promise<Writer>;
  close(): Promise<void>;
}

const canonical = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === 'object' && !Array.isArray(x) && !(x instanceof Date)
      ? Object.fromEntries(Object.entries(x).sort())
      : x,
  );
const connection = () => parseConnection(engine!, section('demo'), env);
const adminConnection = () => parseConnection(engine!, section('demo'), admin);

async function sqlProbe(): Promise<Probe> {
  const connect = () => (engine === 'mysql' ? mysqlClient(connection()) : postgresClient(connection()));
  const dialect = engine === 'mysql' ? mysqlDialect : postgresDialect;
  const q: SqlClient = await (engine === 'mysql' ? mysqlClient(adminConnection()) : postgresClient(adminConnection()));
  const exists = async () => (await q.query(dialect.existing)).length > 0;
  return {
    async dump(instance) {
      const out: string[] = [];
      for (const t of TABLE_NAMES)
        for (const row of await q.query(`SELECT * FROM gw_${t} WHERE instance_id = ${dialect.placeholder(1)}`, [
          instance,
        ]))
          out.push(`${t} ${canonical(row)}`);
      return out.sort();
    },
    async wipe() {
      if (!(await exists())) return;
      for (const t of [...TABLE_NAMES].reverse()) await q.query(`DROP TABLE IF EXISTS gw_${t}`);
      await q.query('DROP TABLE IF EXISTS gw_schema');
    },
    async foreignCreate() {
      await q.query('DROP TABLE IF EXISTS team_notes');
      await q.query('CREATE TABLE team_notes (instance_id VARCHAR(64), note VARCHAR(100))');
      await q.query("INSERT INTO team_notes VALUES ('demo', 'propio')");
    },
    foreignRead: () => q.query('SELECT * FROM team_notes'),
    async failing(after) {
      const real = await connect();
      let writes = 0;
      return new SqlWriter(
        {
          query: async (sql, params) => {
            if (sql.startsWith('INSERT INTO gw_') && ++writes > after) {
              await real.end();
              throw new Error('interrumpido');
            }
            return real.query(sql, params);
          },
          end: async () => {
            await real.end().catch(() => {});
          },
        },
        dialect,
      );
    },
    close: () => q.end(),
  };
}

async function mongoProbe(): Promise<Probe> {
  const connect = async () => {
    const c = new MongoClient(url, { auth: { username: user, password } });
    await c.connect();
    return c;
  };
  const client = new MongoClient(adminUrl, { auth: { username: admin.ANALYTICS_USER, password } });
  await client.connect();
  const db = client.db(adminConnection().database);
  return {
    async dump(instance) {
      const out: string[] = [];
      for (const { name } of await db.listCollections().toArray()) {
        if (name.startsWith('gw_') && name !== 'gw_schema')
          for (const d of await db.collection(name).find({ instance }).toArray()) out.push(`${name} ${canonical(d)}`);
      }
      return out.sort();
    },
    async wipe() {
      await db.dropDatabase();
    },
    async foreignCreate() {
      await db.collection('team_notes').insertOne({ instance: 'demo', note: 'propio' });
    },
    foreignRead: () =>
      db
        .collection('team_notes')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    async failing(after) {
      const c = await connect();
      let writes = 0;
      const real = c.db(connection().database);
      const flaky = new Proxy(real, {
        get: (target, prop) => {
          if (prop !== 'collection') {
            const v = Reflect.get(target, prop);
            return typeof v === 'function' ? v.bind(target) : v;
          }
          return (name: string) => {
            const col = target.collection(name);
            return new Proxy(col, {
              get: (t, p) => {
                if (p === 'bulkWrite' && ++writes > after)
                  return async () => {
                    await c.close();
                    throw new Error('interrumpido');
                  };
                const v = Reflect.get(t, p);
                return typeof v === 'function' ? v.bind(t) : v;
              },
            });
          };
        },
      });
      return new MongoWriter(flaky, () => c.close());
    },
    close: () => client.close(),
  };
}

async function neo4jProbe(): Promise<Probe> {
  const q = await neo4jSession(connection());
  return {
    async dump(instance) {
      const nodes = await q.session.run(
        'MATCH (n:GitWrapped {instance: $instance}) RETURN labels(n) AS labels, properties(n) AS props',
        { instance },
      );
      const rels = await q.session.run(
        'MATCH (a:GitWrapped {instance: $instance})-[r]->(b) RETURN a.uid AS from, type(r) AS type, properties(r) AS props, b.uid AS to',
        { instance },
      );
      const plain = (v: unknown): unknown =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? Object.getPrototypeOf(v) === Object.prototype
            ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]))
            : String(v)
          : Array.isArray(v)
            ? [...v].sort().map(plain)
            : v;
      return [...nodes, ...rels].map((r) => canonical(plain({ ...r }))).sort();
    },
    async wipe() {
      await q.session.run('MATCH (n) DETACH DELETE n');
    },
    async foreignCreate() {
      await q.session.run("CREATE (:Person {instance: 'demo', uid: 'propio'})-[:KNOWS]->(:Note {text: 'propio'})");
    },
    foreignRead: () =>
      q.session.run('MATCH (a:Person)-[r:KNOWS]->(b:Note) WHERE NOT a:GitWrapped RETURN a.uid AS uid, b.text AS text'),
    async failing(after) {
      const real = await neo4jSession(connection());
      let writes = 0;
      return new Neo4jWriter(
        {
          run: async (query, params) => {
            if (query.startsWith('UNWIND') && ++writes > after) {
              await real.session.close();
              throw new Error('interrumpido');
            }
            return real.session.run(query, params);
          },
          close: () => real.session.close(),
        },
        real.end,
      );
    },
    close: async () => {
      await q.session.close();
      await q.end();
    },
  };
}

describe.skipIf(!engine)(`export to ${engine}`, () => {
  let probe: Probe;
  let first: string[];
  beforeAll(async () => {
    probe = engine === 'neo4j' ? await neo4jProbe() : engine === 'mongodb' ? await mongoProbe() : await sqlProbe();
    await probe.wipe();
    await probe.foreignCreate();
  });
  // Leaves the example data loaded: scripts/ci/analytics-integration.sh runs the queries of the documentation on them.
  afterAll(async () => {
    await probe?.wipe();
    await load(full, 'my-team');
    await probe?.close();
  });

  it('first load: the whole model', async () => {
    const written = await load(full);
    first = await probe.dump('demo');
    const model = modelOf(full);
    expect(written).toEqual(Object.fromEntries(TABLE_NAMES.map((t) => [t, model.rows[t].length])));
    expect(written.commit).toBeGreaterThan(1000);
    const nodes = TABLE_NAMES.filter((t) => t !== 'commit_language').reduce((n, t) => n + model.rows[t].length, 0);
    if (engine === 'mongodb') expect(first).toHaveLength(nodes);
    else if (engine === 'neo4j') expect(first.filter((l) => l.includes('"labels"'))).toHaveLength(nodes);
    else expect(first).toHaveLength(TABLE_NAMES.reduce((n, t) => n + model.rows[t].length, 0));
    console.log(`[${engine}] rows ${TABLE_NAMES.map((t) => `${t}=${model.rows[t].length}`).join(' ')}`);
  });

  it('identical second load: same content', async () => {
    await load(full);
    expect(await probe.dump('demo')).toEqual(first);
  });

  it('one person changed, another removed and a repository left out: the same as loading from scratch, without touching the rest', async () => {
    await load(full, 'otra');
    const other = await probe.dump('otra');
    await load(changed());
    const updated = await probe.dump('demo');
    const all = updated.join('\n');
    expect(all).toContain('Luis Renombrado');
    expect(all).not.toContain('"Ana (ejemplo)"');
    expect(all).not.toContain('web-admin');
    expect(await probe.dump('otra')).toEqual(other);
    expect(canonical(await probe.foreignRead())).toContain('propio');
    await probe.wipe();
    await load(changed());
    expect(await probe.dump('demo')).toEqual(updated);
  });

  it('hostile texts are stored as text', async () => {
    const assembled = hostilePeople();
    await runExport({
      engine: engine!,
      section: section('hostil', { commit_messages: true }),
      cfg,
      env,
      load: async () => assembled,
      now: NOW,
      log: () => {},
    });
    const dump = await probe.dump('hostil');
    const model = buildModel({ cfg, assembled, instance: 'hostil', commitMessages: true, now: NOW });
    const stored = dump.join('\n');
    const strings = model.rows.repository.map((r) => r.name as string);
    expect(strings).toHaveLength(HOSTILE.length);
    for (const s of strings) expect(stored).toContain(JSON.stringify(s).slice(1, -1));
    expect(stored).not.toContain('corp.example');
    expect((await probe.dump('demo')).length).toBeGreaterThan(1000);
    await load(changed());
    expect(await probe.dump('hostil')).toEqual(dump);
  });

  it('wrong credentials: fails without showing the secret', async () => {
    const secret = 'Mala-contrasena-9Z';
    const file = join(mkdtempSync(join(tmpdir(), 'gw-an-')), 'x');
    saveDataset(`${file}.json`, full);
    writeFileSync(
      `${file}.yml`,
      `period: { mode: calendar-year, year: 2026 }\nanalytics: { instance: demo, allow_plaintext_to_hosts: [db] }\n`,
    );
    const inUrl = url.replace('://', `://${encodeURIComponent(user)}:${secret}@`);
    const run = (extra: Record<string, string>) =>
      promisify(execFile)(
        'node',
        [
          resolve('packages/cli/dist/cli.js'),
          'export',
          '--to',
          engine!,
          '--config',
          `${file}.yml`,
          '--cache',
          `${file}.json`,
          '--from-cache',
        ],
        { env: { PATH: process.env.PATH!, ...env, ...extra } },
      ).then(
        (r) => ({ code: 0, out: r.stdout + r.stderr }),
        (e: { code: number; stdout: string; stderr: string }) => ({ code: e.code, out: e.stdout + e.stderr }),
      );
    for (const extra of [{ ANALYTICS_PASSWORD: secret }, { ANALYTICS_PASSWORD: '', ANALYTICS_URL: inUrl }] as Record<
      string,
      string
    >[]) {
      const bad = await run(extra);
      console.log(`[${engine}] ${bad.out.trim()}`);
      expect(bad.code).toBe(1);
      expect(bad.out).toContain(`The export to ${engine} failed`);
      expect(bad.out).not.toContain(secret);
      expect(bad.out).not.toContain(password);
    }
    // The same command, with the right password: the bundled command line loads its drivers and writes.
    const good = await run({});
    expect(good.out).toContain(`exported to ${engine}, instance “demo”`);
    expect(good.code).toBe(0);
    expect(good.out).not.toContain(password);
  });

  it('without express permission it connects neither unencrypted nor with a certificate that cannot be verified', async () => {
    const error = await runExport({
      engine: engine!,
      section: section('demo', { allow_plaintext_to_hosts: [] }),
      cfg,
      env,
      load: async () => people(full),
      now: NOW,
      log: () => {},
    }).then(
      () => null,
      (e: Error) => e.message,
    );
    console.log(`[${engine}] ${error}`);
    expect(error).toContain('failed');
  });

  it('interrupted half way: the next run leaves the complete state', async () => {
    await probe.wipe();
    await load(full);
    const before = await probe.dump('demo');
    for (const after of [2, engine === 'neo4j' ? 30 : 6]) {
      const writer = await probe.failing(after);
      await expect(writer.write(modelOf(changed()))).rejects.toThrow();
      await writer.close().catch(() => {});
      // In SQL it is a transaction: no trace of the interrupted one stays.
      if (engine === 'mysql' || engine === 'postgresql') expect(await probe.dump('demo')).toEqual(before);
    }
    await load(changed());
    const recovered = await probe.dump('demo');
    await probe.wipe();
    await load(changed());
    expect(recovered).toEqual(await probe.dump('demo'));
  });
});
