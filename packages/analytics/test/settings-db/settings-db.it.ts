/**
 * The database of the settings against a real server, at `db` (see scripts/ci/analytics-integration.sh), with the engine of
 * GW_AN_ENGINE; “mariadb” speaks the protocol of MySQL. The table is disposable.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { revisionStore } from '../../../../auth/worker/src/revisions';
import { FIRST, envelope, storeContract } from '../../../../auth/worker/test/store-contract';
import { pullStore } from '../../../cli/src/settings-store';
import { settingsDatabase, CREDENTIALS_TABLE, SETTINGS_TABLE } from '../../src/index';
import * as analytics from '../../src/index';
import { mongoClient } from '../../src/writers/mongodb';
import { mysqlClient } from '../../src/writers/mysql';
import { postgresClient } from '../../src/writers/postgresql';
import { parseConnection } from '../../src/connection/connection';

const engine = process.env.GW_AN_ENGINE;
const env = {
  SETTINGS_DATABASE_URL: process.env.GW_AN_URL,
  SETTINGS_DATABASE_USER: process.env.GW_AN_USER,
  SETTINGS_DATABASE_PASSWORD: process.env.GW_AN_PASSWORD,
  SETTINGS_DATABASE_PLAINTEXT_HOSTS: 'db',
};

/** The user of the service may only read, add and create: emptying the database is the administrator's. */
const admin = {
  ...env,
  SETTINGS_DATABASE_URL: process.env.GW_AN_ADMIN_URL || env.SETTINGS_DATABASE_URL,
  SETTINGS_DATABASE_USER: process.env.GW_AN_ADMIN_USER || env.SETTINGS_DATABASE_USER,
};

async function drop(): Promise<void> {
  const kind = engine === 'mariadb' ? 'mysql' : (engine as 'mysql' | 'postgresql' | 'mongodb');
  const c = parseConnection(
    kind,
    {
      url_env: 'SETTINGS_DATABASE_URL',
      user_env: 'SETTINGS_DATABASE_USER',
      password_env: 'SETTINGS_DATABASE_PASSWORD',
      allow_plaintext_to_hosts: ['db'],
    },
    admin,
  );
  if (kind === 'mongodb') {
    const client = await mongoClient(c);
    await client.db(c.database).collection(SETTINGS_TABLE).drop();
    await client.db(c.database).collection(CREDENTIALS_TABLE).drop();
    await client.close();
    return;
  }
  const db = await (kind === 'mysql' ? mysqlClient : postgresClient)(c);
  await db.query(`DROP TABLE IF EXISTS ${SETTINGS_TABLE}`);
  await db.query(`DROP TABLE IF EXISTS ${CREDENTIALS_TABLE}`);
  await db.end();
}

describe.skipIf(!engine || engine === 'neo4j')(`settings in ${engine}`, () => {
  storeContract(`${engine}`, async (first) => {
    await drop();
    const db = settingsDatabase(env)!;
    if (first) {
      await db.create();
      await db.append({ revision: 1, date: new Date().toISOString(), message: 'Settings: first settings', ...first });
    }
    return revisionStore(db);
  });

  it('“settings pull” writes the first settings where there are none, and brings them back', async () => {
    await drop();
    const config = join(mkdtempSync(join(tmpdir(), 'gw-config-')), 'wrapped.yml');
    writeFileSync(config, 'title: Team\nsources: []\n');
    const to = mkdtempSync(join(tmpdir(), 'gw-pull-'));
    const o = { env, load: async () => analytics, log: () => {} };
    await expect(pullStore(to, o)).rejects.toThrow(/--config/);
    await pullStore(to, { ...o, config });
    await pullStore(to, { ...o, config });
    expect(readFileSync(join(to, 'settings.yml'), 'utf8')).toContain('title: Team');
    expect(await settingsDatabase(env)!.list(10)).toHaveLength(1);
  });

  it('an installation that only has the table of the settings gets the one of credentials with the first save', async () => {
    await drop();
    const db = settingsDatabase(env)!;
    expect(await db.credentials()).toEqual([]);
    await db.removeCredential('A_TOKEN', 'x');
    // Several first saves at once: each makes the table it needs.
    await Promise.all(['A_TOKEN', 'B_TOKEN', 'C_TOKEN'].map((n) => db.putCredential(envelope(n), 'x')));
    expect((await db.credentials()).map((c) => c.name)).toEqual(['A_TOKEN', 'B_TOKEN', 'C_TOKEN']);
    const to = mkdtempSync(join(tmpdir(), 'gw-pull-'));
    const config = join(mkdtempSync(join(tmpdir(), 'gw-config-')), 'wrapped.yml');
    writeFileSync(config, 'title: Team\nsources: []\n');
    await pullStore(to, { env, load: async () => analytics, log: () => {}, config });
    expect(JSON.parse(readFileSync(join(to, 'credentials/B_TOKEN.json'), 'utf8'))).toEqual(envelope('B_TOKEN'));
  });

  it('a wrong password fails without repeating it', async () => {
    const o = {
      env: { ...env, SETTINGS_DATABASE_PASSWORD: 'Wrong-password-9' },
      load: async () => analytics,
      log: () => {},
    };
    await expect(pullStore(mkdtempSync(join(tmpdir(), 'gw-pull-')), o)).rejects.toThrow(
      /^The database of the settings failed: (?!.*Wrong-password-9)/,
    );
  });
});
