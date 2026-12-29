/** La compilación ante una recolección incompleta, y lo que se dice de ella en el registro. */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptyEvents, parseConfig } from '@git-wrapped/core';
import { aliasesFor, buildFromConfig, collectDataset, noticeSummary, summarize, waitNotice } from '../src/pipeline';

const now = new Date('2026-12-28T10:00:00Z');
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-coll-'));
const YAML = 'sources:\n  - type: gitea\n    host: git.example.com\n    owners: [acme]\n';
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const repo = { name: 'app', full_name: 'acme/app', owner: { login: 'acme' }, private: false, archived: false, fork: false };

describe('recolección incompleta', () => {
  it('un fallo detiene la compilación y no escribe el sitio', async () => {
    const dir = tmp(); const out = join(tmp(), 'site');
    writeFileSync(join(dir, 'w.yml'), YAML);
    const real = globalThis.fetch;
    globalThis.fetch = (async (u: string) => (String(u).includes('/orgs/') ? reply([repo]) : String(u).includes('issues') ? reply({}, 401) : reply([]))) as typeof fetch;
    try {
      await expect(buildFromConfig(join(dir, 'w.yml'), { out, now, env: { GITEA_TOKEN: 'tok-gitea-1234567' }, log: () => {} })).rejects.toThrow(/incidencias.*acme\/app/);
    } finally { globalThis.fetch = real; }
    expect(existsSync(out)).toBe(false);
  });
  it('lo que no se pudo leer queda en el conjunto de datos y se resume por dato y motivo', async () => {
    const fake = (async (u: string) => (String(u).includes('/orgs/') ? reply([repo, { ...repo, name: 'b', full_name: 'acme/b' }]) : String(u).includes('issues') ? reply({}, 404) : reply([]))) as typeof fetch;
    const d = await collectDataset(parseConfig(YAML), { GITEA_TOKEN: 'tok-gitea-1234567' }, () => {}, now, { fetch: fake });
    expect(noticeSummary(d.notices!)).toEqual([expect.stringMatching(/incidencias: .*404.*\(2: acme\/app, acme\/b\)/)]);
  });
});

describe('alias y resumen de la administración', () => {
  it('un alias de dos personas no se atribuye a ninguna', () => {
    const cfg = parseConfig('people:\n  - { id: a, name: Juan, accounts: [{ platform: github, login: a }] }\n  - { id: b, name: Juan, accounts: [{ platform: github, login: b }] }\n');
    const said: string[] = [];
    expect(aliasesFor(cfg, 'github', undefined, (n) => said.push(n.reason)).has('juan')).toBe(false);
    expect(said).toHaveLength(1);
  });
  it('cuenta los meses en la zona horaria y, con solo el periodo, lo de dentro', () => {
    const events = emptyEvents();
    events.commits.push({ repo: 'a', sha: '1', date: '2025-12-31T23:30:00Z', additions: 1, deletions: 0, files: 1, message: 'x' });
    events.pulls.push({ repo: 'a', number: 1, createdAt: '2024-01-01T00:00:00Z', state: 'open', additions: 0, deletions: 0, reviewers: [] });
    const row = summarize({ person: { id: 'a', name: 'A', accounts: [] }, events, sources: [] }, now, 'Europe/Madrid', { start: '2026-01-01', end: '2026-12-31' });
    expect(row.repos.a!.months).toEqual({ '2026-01': 1 });
    expect(row.first).toBe('2026-01-01');
    expect(row.prs).toBe(0);
  });
});

describe('límite de uso en la línea de órdenes', () => {
  it('avisa una sola vez, con la fuente y la hora, aunque esperen varias lecturas', () => {
    const lines: string[] = [];
    const wait = waitNotice('GitHub acme', 'Europe/Madrid', (l) => lines.push(l));
    for (const s of [0, 1, 2, 3]) wait(new Date(Date.parse('2026-05-01T10:40:00Z') + s * 1000));
    expect(lines).toEqual(['aviso: GitHub acme: límite de uso de la API; se espera hasta las 12:40 (Europe/Madrid)']);
    wait(new Date('2026-05-01T11:40:00Z'));
    expect(lines).toHaveLength(2);
  });
  it('la compilación espera lo que pide el servidor, hasta 65 minutos', async () => {
    const sleeps: number[] = []; const lines: string[] = [];
    let limited = false;
    const fake = (async (u: string) => {
      if (String(u).includes('/orgs/') && !limited) { limited = true; return new Response('{}', { status: 429, headers: { 'retry-after': '3000' } }); }
      return reply(String(u).includes('/orgs/') ? [repo] : []);
    }) as typeof fetch;
    await collectDataset(parseConfig(YAML), { GITEA_TOKEN: 'tok-gitea-1234567' }, (l) => lines.push(l), now, { fetch: fake, sleep: async (ms) => { sleeps.push(ms); } });
    expect(sleeps).toEqual([3_000_000]);
    expect(lines.filter((l) => l.includes('límite de uso'))).toEqual([expect.stringContaining('gitea git.example.com')]);
  });
});
