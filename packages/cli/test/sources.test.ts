import { describe, expect, it } from 'vitest';
import { DEMO_PERSONA, PLATFORM_LIST, parseConfig, syntheticEvents } from '@git-wrapped/core';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { folderName } from '@git-wrapped/collect/node';
import { assemblePeople } from '@git-wrapped/collect/node';
import { accountLabels, aliasesFor, collectDataset, writeSite } from '../src/pipeline';
import { exampleConfig, formatCatalog, sourceExample } from '../src/sources';
import { json, mockServer } from '../../collect/test/helpers';

describe('git-wrapped init y sources list', () => {
  it('cada plataforma tiene una configuración de ejemplo válida', () => {
    for (const p of PLATFORM_LIST) {
      const cfg = parseConfig(exampleConfig(p.id));
      expect(cfg.sources[0]!.type, p.id).toBe(p.id);
    }
    expect(() => exampleConfig('svn')).toThrow(/Plataforma desconocida: «svn»/);
    expect(sourceExample('nada')).toBeNull();
  });
  it('el catálogo impreso nombra campos, variable de entorno, permisos y datos de cada plataforma', () => {
    const text = formatCatalog();
    for (const p of PLATFORM_LIST) expect(text).toContain(p.id);
    expect(text).toContain('token: variable GITEA_TOKEN');
    expect(text).toContain('token: variable BITBUCKET_TOKEN (y BITBUCKET_USER con el usuario)');
    expect(text).toContain('servidor por defecto: codeberg.org');
    expect(text).toMatch(/azure-devops[\s\S]*líneas solo archivos/);
    expect(text).toMatch(/sourcehut[\s\S]*PR no, revisiones no, incidencias no/);
    expect(text).toContain('permisos mínimos: Code: Read');
    expect(formatCatalog(PLATFORM_LIST, 'en')).toContain('A fine-grained token');
  });
});

describe('recolección con varias plataformas a la vez', () => {
  it('une en una persona las cuentas de Gitea, Bitbucket y Gerrit y avisa de los autores sin cuenta', async () => {
    const cfg = parseConfig(`
sources:
  - { type: gitea, host: git.example.com, owners: [acme] }
  - { type: bitbucket, workspace: acme, line_stats: false }
  - { type: sourcehut, users: ["~ana"] }
people:
  - id: ana
    name: Ana Pérez
    accounts: [{ platform: gitea, host: git.example.com, login: ana }, { platform: bitbucket, login: anap }, { platform: sourcehut, login: "~ana" }]
    aliases: ["email:ana@x.io"]
visibility: all
publish_private_data_unencrypted: true
`);
    const commit = (sha: string, login: string | null) => ({ sha, commit: { message: 'm', author: { name: 'N', email: 'n@x.io', date: '2026-03-01T10:00:00Z' }, committer: { date: '2026-03-01T10:00:00Z' } }, author: login ? { login } : null, parents: [], stats: { additions: 4, deletions: 0, total: 4 }, files: [{ filename: 'a.ts' }] });
    const srv = mockServer([
      [/git\.example\.com\/api\/v1\/orgs\/acme\/repos/, json([{ name: 'app', full_name: 'acme/app', owner: { login: 'acme' }, private: false, archived: false, fork: false }])],
      [/git\.example\.com\/api\/v1\/repos\/acme\/app\/commits/, json([commit('g1', 'ana'), commit('g2', null)])],
      [/git\.example\.com\/api\/v1\/repos\/acme\/app\/(pulls|issues)/, json([])],
      [/api\.bitbucket\.org\/2\.0\/repositories\/acme\?/, json({ values: [{ slug: 'lib', full_name: 'acme/lib', is_private: false, has_issues: false }] })],
      [/repositories\/acme\/lib\/commits/, json({ values: [{ hash: 'b1', date: '2026-03-02T10:00:00Z', message: 'x', author: { raw: 'A', user: { account_id: 'anap', nickname: 'Anita' } }, parents: [] }] })],
      [/repositories\/acme\/lib\/(pullrequests|pipelines)/, json({ values: [] })],
      [/git\.sr\.ht\/query/, (c) => {
        const q = JSON.parse(c.body ?? '{}') as { query: string };
        return q.query.includes('repositories(')
          ? json({ data: { user: { repositories: { results: [{ rid: 'r', name: 'sh', visibility: 'PUBLIC' }], cursor: null } } } })
          : json({ data: { repository: { log: { results: [{ id: 's1', author: { name: 'Ana Pérez', email: 'other@x.io', time: '2026-03-03T10:00:00Z' }, committer: { name: 'Ana Pérez', email: 'other@x.io', time: '2026-03-03T10:00:00Z' }, message: 'm', parents: [], diff: '' }], cursor: null } } } });
      }],
    ]);
    const env = { GITEA_TOKEN: 'gitea-token-12345', BITBUCKET_TOKEN: 'bb-token-12345678', SOURCEHUT_TOKEN: 'sh-token-123456' };
    const logs: string[] = [];
    const d = await collectDataset(cfg, env, (m) => logs.push(m), new Date('2026-12-01T00:00:00Z'), { fetch: srv.fetch, sleep: async () => {} });
    expect(d.unmatched).toEqual(['N <n@x.io> (1)']);
    expect(aliasesFor(cfg, 'sourcehut').get('ana pérez')).toBe('~ana');
    const out = assemblePeople(d.events, cfg.people, { mode: 'all-contributors', exclude: [], names: d.names });
    expect(out).toHaveLength(1);
    expect(out[0]!.person.id).toBe('ana');
    expect(out[0]!.events.commits.map((c) => c.sha).sort()).toEqual(['b1', 'g1', 's1']);
    expect(out[0]!.sources.sort()).toEqual(['bitbucket', 'gitea', 'sourcehut']);
    expect(logs.join('\n')).not.toMatch(/token-12345/);
  });
});

describe('lo que se publica de las identidades', () => {
  it('ni el inquilino, ni el objeto, ni el apodo de Bitbucket: el nombre se muestra y el account_id solo sirve para reconocer', async () => {
    const out = mkdtempSync(join(tmpdir(), 'gw-id-'));
    try {
      const cfg = parseConfig('encrypt: false\n');
      const d = syntheticEvents(3, DEMO_PERSONA, '2026-01-01', '2026-12-31');
      d.reviews = [{ repo: 'r', pr: 1, date: '2026-03-01T00:00:00Z', state: 'APPROVED', author: '557058:otra' }];
      d.pulls = [{ repo: 'r', number: 2, createdAt: '2026-03-01T00:00:00Z', mergedAt: null, closedAt: null, state: 'open', additions: 0, deletions: 0, reviewers: ['557058:otra'], firstReviewAt: null }];
      const assembled = [{ person: { id: 'ana', name: 'Ana', accounts: [{ platform: 'bitbucket', login: '557058:ana' }, { platform: 'azure-devops', login: 'ana@x.io', tenant: 'aaaaaaaa-0000-0000-0000-000000000001', subject: 'bbbbbbbb-0000-0000-0000-000000000002' }] }, events: d, sources: ['bitbucket'] }];
      await writeSite({ cfg, assembled, out, webDir: join(out, 'no-web'), now: new Date('2026-12-01T00:00:00Z'), env: {}, log: () => {}, labels: accountLabels(new Map([['bitbucket:bitbucket.org:557058:otra', 'Otra Persona']])) });
      const all = ['data/index.json', 'data/summary.json', 'data/people/ana.json', 'data/config.json'].map((f) => readFileSync(join(out, f), 'utf8')).join('\n');
      expect(all).not.toMatch(/aaaaaaaa-0000|bbbbbbbb-0000|ana@x\.io/);
      expect(all).toContain('"login":"557058:ana"');
      expect(all).toContain('Otra Persona');
      expect(all).not.toContain('557058:otra');
      expect(JSON.parse(readFileSync(join(out, 'data/index.json'), 'utf8'))[0].login).toBeUndefined();
    } finally { rmSync(out, { recursive: true, force: true }); }
  });
  it('el nombre de la carpeta de un repositorio local vale con rutas de Windows y de Unix', () => {
    expect(folderName('C:\\code\\mi-app')).toBe('mi-app');
    expect(folderName('/srv/git/app/')).toBe('app');
    expect(folderName('.\\repos/x\\app\\')).toBe('app');
  });
});

describe('admins y exclude con direcciones de correo', () => {
  it('un correo suelto en admins no se publica como un usuario de GitHub', async () => {
    const out = mkdtempSync(join(tmpdir(), 'gw-adm-'));
    try {
      const cfg = parseConfig('encrypt: false\nadmins: [ana@example.com, dev.azure.com/eve@example.com, bo]\n');
      await writeSite({ cfg, assembled: [], out, webDir: join(out, 'no-web'), now: new Date('2026-12-01T00:00:00Z'), env: {}, log: () => {} });
      expect(JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8')).admins).toEqual(['dev.azure.com/eve', 'bo']);
    } finally { rmSync(out, { recursive: true, force: true }); }
  });
  it('exclude vale en todas las plataformas, también con la parte publicada de una cuenta que es un correo', () => {
    const d = syntheticEvents(3, DEMO_PERSONA, '2026-01-01', '2026-12-31');
    const data = new Map([['github:ana', d], ['gitlab:gitlab.com:ana', d], ['azure-devops:dev.azure.com:eve@example.com', d], ['github:bo', d]]);
    const out = assemblePeople(data, [], { mode: 'all-contributors', exclude: ['ana', 'eve'] });
    expect(out.map((a) => a.person.accounts[0]!.login)).toEqual(['bo']);
    const listed = [{ id: 'eve', name: 'Eve', accounts: [{ platform: 'azure-devops', login: 'eve@example.com' }] }];
    expect(assemblePeople(data, listed, { mode: 'list', exclude: ['eve'] })).toEqual([]);
  });
});
