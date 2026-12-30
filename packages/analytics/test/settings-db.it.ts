/**
 * The database of the settings against a real server, at `db` (see scripts/analytics-integration.sh), with the engine of
 * GW_AN_ENGINE; “mariadb” speaks the protocol of MySQL. The table is disposable.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { revisionStore } from '../../../auth/worker/src/revisions';
import { FIRST, storeContract } from '../../../auth/worker/test/store-contract';
import { pullStore } from '../../cli/src/settings-store';
import { settingsDatabase, SETTINGS_TABLE } from '../src/index';
import * as analytics from '../src/index';
import { mongoClient } from '../src/writers/mongodb';
import { mysqlClient } from '../src/writers/mysql';
import { postgresClient } from '../src/writers/postgresql';
import { parseConnection } from '../src/connection';

const engine = process.env.GW_AN_ENGINE;
const env = {
  SETTINGS_DATABASE_URL: process.env.GW_AN_URL, SETTINGS_DATABASE_USER: process.env.GW_AN_USER,
  SETTINGS_DATABASE_PASSWORD: process.env.GW_AN_PASSWORD, SETTINGS_DATABASE_PLAINTEXT_HOSTS: 'db',
};

/** The user of the service may only read, add and create: emptying the database is the administrator's. */
const admin = { ...env, SETTINGS_DATABASE_URL: process.env.GW_AN_ADMIN_URL || env.SETTINGS_DATABASE_URL, SETTINGS_DATABASE_USER: process.env.GW_AN_ADMIN_USER || env.SETTINGS_DATABASE_USER };

async function drop(): Promise<void> {
  const kind = engine === 'mariadb' ? 'mysql' : (engine as 'mysql' | 'postgresql' | 'mongodb');
  const c = parseConnection(kind, { url_env: 'SETTINGS_DATABASE_URL', user_env: 'SETTINGS_DATABASE_USER', password_env: 'SETTINGS_DATABASE_PASSWORD', allow_plaintext_to_hosts: ['db'] }, admin);
  if (kind === 'mongodb') {
    const client = await mongoClient(c);
    await client.db(c.database).collection(SETTINGS_TABLE).drop();
    await client.close();
    return;
  }
  const db = await (kind === 'mysql' ? mysqlClient : postgresClient)(c);
  await db.query(`DROP TABLE IF EXISTS ${SETTINGS_TABLE}`);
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

  it('a wrong password fails without repeating it', async () => {
    const o = { env: { ...env, SETTINGS_DATABASE_PASSWORD: 'Wrong-password-9' }, load: async () => analytics, log: () => {} };
    await expect(pullStore(mkdtempSync(join(tmpdir(), 'gw-pull-')), o)).rejects.toThrow(/^The database of the settings failed: (?!.*Wrong-password-9)/);
  });
});
