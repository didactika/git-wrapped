import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { exportFromConfig } from '../../cli/src/commands/export';
import { buildFromConfig, saveDataset } from '../../cli/src/pipeline';
import { counts } from '../src/model/schema';
import type { Model } from '../src/model/schema';
import { NOW, syntheticDataset } from './fixture';

/** What a writer receives: it is everything that can reach a database. */
const written = vi.hoisted(() => [] as unknown[]);
vi.mock('../src/writers/postgresql', () => ({
  postgresWriter: async () => ({
    write: async (m: Model) => {
      written.push(m);
      return counts(m);
    },
    close: async () => {},
  }),
}));

// The identifier of the accounts is asked to the provider: here a fake one answers, so that the test does not depend on the network.
const users = (async () => new Response('{"id":1}')) as typeof fetch;

describe('git-wrapped export of an encrypted instance', () => {
  it('never writes the master key, the personal keys or the links', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gw-nokeys-'));
    const cache = join(dir, 'dataset.json');
    const cfg = join(dir, 'wrapped.yml');
    const keysOut = join(dir, 'secretos', 'keys.json');
    saveDataset(cache, syntheticDataset());
    writeFileSync(
      cfg,
      'encrypt: true\nperiod: { mode: calendar-year, year: 2026 }\nanalytics: { instance: t, commit_messages: true, export_readable_data_of_encrypted_instance: true }\n',
    );
    const env = {
      WRAPPED_MASTER_KEY: 'M'.repeat(43),
      ANALYTICS_URL: 'postgresql://db.example.com/wrapped',
      ANALYTICS_USER: 'u',
      ANALYTICS_PASSWORD: 'contrasena-larga',
    };
    await buildFromConfig(cfg, {
      out: join(dir, 'site'),
      cache,
      fromCache: true,
      keysOut,
      env,
      now: NOW,
      log: () => {},
      fetch: users,
    });
    const keys = JSON.parse(readFileSync(keysOut, 'utf8')) as {
      people: Record<string, { file: string; key: string; link: string }>;
    };
    const secrets = [env.WRAPPED_MASTER_KEY, ...Object.values(keys.people).flatMap((p) => [p.key, p.file, p.link])];
    expect(secrets.length).toBeGreaterThan(30);

    const logs: string[] = [];
    await exportFromConfig(cfg, {
      to: 'postgresql',
      cache,
      fromCache: true,
      env,
      now: NOW,
      log: (l) => logs.push(l),
      load: () => import('../src/index'),
    });

    expect(written).toHaveLength(1);
    expect(counts(written[0] as Model).person).toBeGreaterThan(0);
    const out = JSON.stringify(written[0]) + logs.join('\n') + readFileSync(cache, 'utf8');
    for (const secret of secrets) expect(out).not.toContain(secret);
    expect(out).not.toContain('#u=');
  });
});
