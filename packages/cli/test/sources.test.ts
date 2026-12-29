import { describe, expect, it } from 'vitest';
import { PLATFORM_LIST, parseConfig } from '@git-wrapped/core';
import { assemblePeople } from '@git-wrapped/collect/node';
import { aliasesFor, collectDataset } from '../src/pipeline';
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
`);
    const commit = (sha: string, login: string | null) => ({ sha, commit: { message: 'm', author: { name: 'N', email: 'n@x.io', date: '2026-03-01T10:00:00Z' }, committer: { date: '2026-03-01T10:00:00Z' } }, author: login ? { login } : null, parents: [], stats: { additions: 4, deletions: 0, total: 4 }, files: [{ filename: 'a.ts' }] });
    const srv = mockServer([
      [/git\.example\.com\/api\/v1\/orgs\/acme\/repos/, json([{ name: 'app', full_name: 'acme/app', owner: { login: 'acme' }, private: false, archived: false, fork: false }])],
      [/git\.example\.com\/api\/v1\/repos\/acme\/app\/commits/, json([commit('g1', 'ana'), commit('g2', null)])],
      [/git\.example\.com\/api\/v1\/repos\/acme\/app\/(pulls|issues)/, json([])],
      [/api\.bitbucket\.org\/2\.0\/repositories\/acme\?/, json({ values: [{ slug: 'lib', full_name: 'acme/lib', is_private: false, has_issues: false }] })],
      [/repositories\/acme\/lib\/commits/, json({ values: [{ hash: 'b1', date: '2026-03-02T10:00:00Z', message: 'x', author: { raw: 'A', user: { nickname: 'anap' } }, parents: [] }] })],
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
