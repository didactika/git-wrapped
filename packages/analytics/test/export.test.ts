import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { exportFromConfig } from '../../cli/src/export';
import { saveDataset } from '../../cli/src/pipeline';
import { NOW, syntheticDataset } from './fixture';

const dir = mkdtempSync(join(tmpdir(), 'gw-export-'));
const cache = join(dir, 'dataset.json');
saveDataset(cache, syntheticDataset());
const write = (name: string, yaml: string) => { const f = join(dir, name); writeFileSync(f, yaml); return f; };
const run = async (yaml: string, extra: { to?: string; dryRun?: boolean } = {}) => {
  const logs: string[] = [];
  await exportFromConfig(write('wrapped.yml', `period: { mode: calendar-year, year: 2026 }\n${yaml}`), { cache, fromCache: true, env: {}, now: NOW, log: (l) => logs.push(l), load: () => import('../src/index'), ...extra });
  return logs.join('\n');
};

describe('git-wrapped export', () => {
  it('pide la sección analytics, la instancia y un motor', async () => {
    await expect(run('', { to: 'neo4j' })).rejects.toThrow(/analytics/);
    await expect(run('analytics: {}', { to: 'neo4j' })).rejects.toThrow(/instance/);
    await expect(run('analytics: { instance: t }')).rejects.toThrow(/--to/);
    await expect(run('analytics: { instance: t }', { to: 'oracle' })).rejects.toThrow(/--to/);
    await expect(run('analytics: { instance: t, password: secreto }', { to: 'neo4j' })).rejects.toThrow(/analytics/);
  });

  it('una instancia cifrada exige pedirlo expresamente', async () => {
    await expect(run('encrypt: true\nanalytics: { instance: t }', { to: 'neo4j', dryRun: true })).rejects.toThrow(/export_readable_data_of_encrypted_instance/);
    await expect(run('encrypt: true\nanalytics: { instance: t, export_readable_data_of_encrypted_instance: true }', { to: 'neo4j', dryRun: true })).resolves.toContain('prueba sin escribir');
  });

  it('con --dry-run cuenta lo que escribiría, sin dirección ni conexión', async () => {
    const out = await run('analytics: { instance: t, engine: mysql }', { dryRun: true });
    expect(out).toMatch(/mysql, instancia «t»: person 12,/);
  });

  it('sin dirección no recoge nada', async () => {
    await expect(run('analytics: { instance: t }', { to: 'postgresql' })).rejects.toThrow(/ANALYTICS_URL/);
  });
});
