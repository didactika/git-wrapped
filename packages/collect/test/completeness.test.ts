/** Que la recolección no publique datos a medias: fallos, límites, periodo, revisiones y atribución. */
import { describe, expect, it } from 'vitest';
import { ConfigSchema, type SourceOf } from '@git-wrapped/core';
import { GitHub, collectGitHubOrg } from '../src/github';
import { GitLab, collectGitLabGroups, gitlabResolver } from '../src/gitlab';
import { collectGitea } from '../src/gitea';
import type { Notice } from '../src/common';
import { ctx, json, mockServer, type Call } from './helpers';

const noSleep = async () => {};

// ---------------------------------------------------------------- GitHub

interface Fake { repos?: object[]; commits?: (repo: string, after: string | null) => Response | object[]; pulls?: (repo: string, call: Call) => Response | object[]; issues?: (repo: string) => Response | object[]; reviews?: object[] }
const ghRepo = (name: string, over: object = {}) => ({ name, private: false, archived: false, fork: false, owner: { login: 'acme' }, ...over });
const ghCommit = (oid: string, date = '2026-03-01T10:00:00Z') => ({ oid, committedDate: date, additions: 1, deletions: 0, changedFilesIfAvailable: 1, message: `m ${oid}`, parents: { totalCount: 1 }, author: { name: 'Ana', user: { login: 'ana' } } });
const ghPull = (number: number, createdAt: string, updatedAt: string, reviews: object[] = [], more = false, over: object = {}) => ({
  number, createdAt, updatedAt, mergedAt: null, closedAt: null, state: 'OPEN', additions: 1, deletions: 0, author: { login: 'ana' }, reviews: { pageInfo: { hasNextPage: more, endCursor: 'r1' }, nodes: reviews }, ...over,
});
const review = (login: string, submittedAt: string) => ({ author: { login }, submittedAt, state: 'APPROVED' });

function github(f: Fake) {
  const end = { hasNextPage: false, endCursor: '' };
  const data = (d: unknown) => json({ data: d });
  const srv = mockServer([
    [/orgs\/acme\/repos/, json(f.repos ?? [ghRepo('app')])],
    [/\/languages/, json({ PHP: 1 })],
    [/graphql/, (call) => {
      const { query, variables } = JSON.parse(call.body as string) as { query: string; variables: { name: string; after: string | null } };
      const out = (v: Response | object[] | undefined, wrap: (nodes: object[]) => unknown) => (v instanceof Response ? v.clone() : data(wrap(v ?? [])));
      if (query.includes('history')) return out(f.commits?.(variables.name, variables.after), (nodes) => ({ repository: { defaultBranchRef: { target: { history: { pageInfo: end, nodes } } } } }));
      if (query.includes('pullRequests')) return out(f.pulls?.(variables.name, call), (nodes) => ({ repository: { pullRequests: { pageInfo: end, nodes } } }));
      if (query.includes('pullRequest(')) return data({ repository: { pullRequest: { reviews: { pageInfo: end, nodes: f.reviews ?? [] } } } });
      return out(f.issues?.(variables.name), (nodes) => ({ repository: { issues: { pageInfo: end, nodes } } }));
    }],
  ]);
  return srv;
}
const ghSrc = (repos: object = {}) => ConfigSchema.parse({ sources: [{ type: 'github', org: 'acme', repos }] }).sources[0] as SourceOf<'github'>;
const runGitHub = (f: Fake, o: { since?: string; repos?: object } = {}) => {
  const srv = github(f);
  const notices: Notice[] = [];
  const people = collectGitHubOrg(new GitHub({ token: 't', fetch: srv.fetch, sleep: noSleep }), ghSrc(o.repos), { visibility: 'all', since: o.since, warn: (n) => notices.push(n) });
  return { srv, notices, people };
};

describe('GitHub: nunca datos a medias', () => {
  it('un 500 que persiste al leer los PR detiene la recolección y dice qué repositorio y qué paso', async () => {
    const { people } = runGitHub({ commits: () => [ghCommit('a')], pulls: () => json({ message: 'boom' }, { status: 500 }) });
    await expect(people).rejects.toThrow(/pull requests y revisiones» de acme\/app \(GitHub acme\).*HTTP 500.*incompleto/s);
  });
  it('un error de GraphQL con datos parciales no se toma por «sin incidencias»', async () => {
    const { people } = runGitHub({ issues: () => json({ data: { repository: null }, errors: [{ message: 'Something else failed' }] }) });
    await expect(people).rejects.toThrow(/incidencias.*acme\/app/);
  });
  it('un límite de uso de GraphQL (200 con RATE_LIMITED) se reintenta', async () => {
    let n = 0;
    const { people } = runGitHub({ commits: () => (n++ ? [ghCommit('a')] : json({ errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] }, { headers: { 'retry-after': '1' } })) });
    expect((await people).get('ana')!.commits).toHaveLength(1);
  });
  it('un fallo de red se reintenta', async () => {
    const srv = github({ commits: () => [ghCommit('a')] });
    let failed = false;
    const flaky = ((u: string, i?: RequestInit) => { if (!failed) { failed = true; return Promise.reject(new TypeError('fetch failed')); } return srv.fetch(u, i); }) as typeof fetch;
    const people = await collectGitHubOrg(new GitHub({ token: 't', fetch: flaky, sleep: noSleep }), ghSrc(), { visibility: 'all' });
    expect(people.get('ana')!.commits).toHaveLength(1);
  });
  it('sin permiso o desactivado en un repositorio: aviso y sigue', async () => {
    const { people, notices } = runGitHub({ commits: () => [ghCommit('a')], issues: () => json({ errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible' }] }) });
    expect((await people).get('ana')!.commits).toHaveLength(1);
    expect(notices).toEqual([expect.objectContaining({ repo: 'acme/app', step: 'incidencias', reason: expect.stringContaining('403') })]);
  });
  it('si ningún repositorio deja leer los commits, falla', async () => {
    const { people } = runGitHub({ repos: [ghRepo('a'), ghRepo('b')], commits: () => json({ errors: [{ type: 'FORBIDDEN', message: 'no' }] }) });
    await expect(people).rejects.toThrow(/ninguno de los 2 repositorios/);
  });
  it('pide los PR por actualización y recoge la revisión del periodo en un PR antiguo, con todas sus páginas de revisiones', async () => {
    const { people, srv } = runGitHub({
      pulls: () => [ghPull(1, '2024-01-01T00:00:00Z', '2026-05-01T00:00:00Z', [review('luis', '2026-05-01T00:00:00Z')], true), ghPull(2, '2024-01-01T00:00:00Z', '2024-02-01T00:00:00Z')],
      reviews: [review('pau', '2026-05-02T00:00:00Z')],
    }, { since: '2026-01-01T00:00:00Z' });
    const got = await people;
    expect(srv.calls.some((c) => c.body?.includes('UPDATED_AT'))).toBe(true);
    expect(got.get('luis')!.reviews).toHaveLength(1);
    expect(got.get('pau')!.reviews).toHaveLength(1);
    expect(got.get('ana')!.pulls).toHaveLength(1);
  });
  it('un commit de la bifurcación y del original se cuenta una vez, en el original, venga en el orden que venga', async () => {
    const { people } = runGitHub({ repos: [ghRepo('a-fork', { fork: true }), ghRepo('upstream')], commits: (repo) => (repo === 'a-fork' ? [ghCommit('s1'), ghCommit('s2')] : [ghCommit('s1')]) }, { repos: { forks: true } });
    const ana = (await people).get('ana')!;
    expect(ana.commits.map((c) => [c.sha, c.repo])).toEqual([['s1', 'upstream'], ['s2', 'a-fork']]);
  });
  it('lee varios repositorios a la vez, como mucho cuatro', async () => {
    let now = 0; let max = 0;
    const srv = github({ repos: Array.from({ length: 12 }, (_, i) => ghRepo(`r${i}`)) });
    const slow = (async (u: string, i?: RequestInit) => { now++; max = Math.max(max, now); await new Promise((r) => setTimeout(r, 5)); now--; return srv.fetch(u, i); }) as typeof fetch;
    await collectGitHubOrg(new GitHub({ token: 't', fetch: slow, sleep: noSleep }), ghSrc(), { visibility: 'all' });
    expect(max).toBe(4);
  });
});

// ---------------------------------------------------------------- GitLab

const project = (id: number, path: string, over: object = {}) => ({ id, path, path_with_namespace: `team/${path}`, visibility: 'private', archived: false, ...over });
const glCommit = (id: string, name: string, email: string) => ({ id, created_at: '2026-04-01T10:00:00Z', committed_date: '2026-04-01T10:00:00Z', message: id, author_name: name, author_email: email, parent_ids: ['p'], stats: { additions: 1, deletions: 0, total: 1 } });
const mr = { iid: 4, created_at: '2024-04-01T10:00:00Z', merged_at: '2026-04-05T10:00:00Z', closed_at: null, state: 'merged', author: { username: 'ana' }, reviewers: [{ username: 'asignada' }] };
const note = (username: string, created_at: string, body: string, system = false) => ({ body, system, created_at, author: { username } });
const glSrc = (repos: object = {}) => ConfigSchema.parse({ sources: [{ type: 'gitlab', host: 'gitlab.example.com', groups: ['team'], repos }] }).sources[0] as SourceOf<'gitlab'>;

function gitlab(routes: Parameters<typeof mockServer>[0], opts: { since?: string; projects?: object[]; aliases?: Map<string, string> } = {}) {
  const srv = mockServer([
    ...routes,
    [/groups\/team\/projects/, json(opts.projects ?? [project(1, 'app')])],
    [/members\/all/, json([{ username: 'ana', name: 'Ana Ruiz' }, { username: 'luis', name: 'Luis Gil' }])],
    [/./, json([])],
  ]);
  const notices: Notice[] = [];
  const res = collectGitLabGroups(new GitLab({ host: 'gitlab.example.com', token: 't', fetch: srv.fetch, sleep: noSleep }), glSrc(), { visibility: 'all', since: opts.since, aliases: opts.aliases, warn: (n) => notices.push(n) });
  return { srv, notices, res };
}

describe('GitLab: nunca datos a medias', () => {
  it('un 500 en los merge requests detiene la recolección con el proyecto y el paso', async () => {
    await expect(gitlab([[/merge_requests\?/, json({}, { status: 500 })]]).res).rejects.toThrow(/merge requests» de team\/app/);
  });
  it('un 403 de pipelines es un aviso; un 429 se reintenta', async () => {
    const { res, notices } = gitlab([
      [/pipelines/, json({ message: '403 Forbidden' }, { status: 403 })],
      [/repository\/commits/, (_c, n) => (n === 1 ? json({}, { status: 429, headers: { 'retry-after': '1' } }) : json([glCommit('c1', 'Ana Ruiz', 'a@x.io')]))],
    ]);
    expect((await res).people.get('ana')!.commits).toHaveLength(1);
    expect(notices.map((n) => n.step)).toEqual(['pipelines']);
  });
  it('pide lo actualizado en el periodo, pagina con x-next-page y no usa la forma reducida de los proyectos', async () => {
    const { res, srv } = gitlab([
      [/repository\/commits.*&page=1/, json([glCommit('c1', 'Ana Ruiz', 'a@x.io')], { headers: { 'x-next-page': '2' } })],
      [/repository\/commits.*&page=2/, json([glCommit('c2', 'Ana Ruiz', 'a@x.io')])],
    ], { since: '2026-01-01T00:00:00Z' });
    expect((await res).people.get('ana')!.commits).toHaveLength(2);
    for (const re of [/merge_requests\?/, /issues\?/, /pipelines\?/]) expect(srv.calls.find((c) => re.test(c.url))!.url).toContain('updated_after=2026-01-01');
    expect(srv.calls.some((c) => /created_after|simple=true/.test(c.url))).toBe(false);
  });
  it('las revisiones son las aprobaciones y comentarios de otros, con su fecha', async () => {
    const { res } = gitlab([
      [/merge_requests\/4\/notes/, json([
        note('ana', '2026-04-01T09:00:00Z', 'la autora responde'),
        note('luis', '2026-04-02T09:00:00Z', 'una pregunta'), note('luis', '2026-04-02T11:00:00Z', 'approved this merge request', true),
        note('luis', '2026-04-03T09:00:00Z', 'otra cosa'), note('luis', '2026-04-03T09:10:00Z', 'added 1 commit', true),
        note('project_1_bot_x', '2026-04-01T09:00:00Z', 'informe automático'),
      ])],
      [/merge_requests\?/, json([mr])],
    ]);
    const { people } = await res;
    expect(people.get('luis')!.reviews.map((r) => [r.date, r.state, r.author])).toEqual([['2026-04-02T09:00:00.000Z', 'APPROVED', 'ana'], ['2026-04-03T09:00:00.000Z', 'COMMENTED', 'ana']]);
    expect(people.get('ana')!.pulls[0]).toMatchObject({ reviewers: ['luis'], firstReviewAt: '2026-04-02T09:00:00.000Z', mergedAt: '2026-04-05T10:00:00Z' });
    expect([...people.keys()].sort()).toEqual(['ana', 'luis']);
  });
  it('si las notas no se pueden leer, usa los revisores asignados y lo avisa', async () => {
    const { res, notices } = gitlab([[/notes/, json({}, { status: 403 })], [/merge_requests\?/, json([mr])]]);
    const { people } = await res;
    expect(people.get('asignada')!.reviews[0]).toMatchObject({ date: mr.created_at, state: 'REVIEWER' });
    expect(notices[0]!.reason).toContain('revisores asignados');
  });
  it('avisa cuando el límite de páginas deja datos sin leer', async () => {
    const { res, notices } = gitlab([[/members\/all/, json([], { headers: { 'x-next-page': '2' } })]]);
    await res;
    expect(notices.map((n) => n.reason)).toEqual([expect.stringContaining('límite')]);
  });
});

describe('GitLab: atribución de commits', () => {
  const members = [{ username: 'ana', name: 'Ana Ruiz' }, { username: 'jgarcia', name: 'Juan García' }, { username: 'jgarcia2', name: 'Juan García' }, { username: 'info', name: 'Cuenta General', email: 'info@empresa.io' }];
  const who = (name: string, email: string) => gitlabResolver('gitlab.example.com', members, new Map([['ana@casa.io', 'ana']]))(name, email);
  it('nunca por la parte local de un correo ajeno', () => {
    expect(who('Alguien de fuera', 'ana@otra-empresa.com')).toEqual({ login: null });
    expect(who('X', 'info@otra.com')).toEqual({ login: null });
  });
  it('un nombre de dos cuentas es ambiguo', () => {
    expect(who('Juan García', 'j@x.io')).toEqual({ login: null, ambiguous: ['jgarcia', 'jgarcia2'] });
  });
  it('alias, correo de miembro, noreply de la instancia y nombre único', () => {
    expect(who('Juan García', 'ana@casa.io')).toEqual({ login: 'ana' });
    expect(who('?', 'info@empresa.io')).toEqual({ login: 'info' });
    expect(who('?', '123-jgarcia2@users.noreply.gitlab.example.com')).toEqual({ login: 'jgarcia2' });
    expect(who('?', '123-jgarcia2@users.noreply.otra.com')).toEqual({ login: null });
    expect(who('Ana Ruiz', 'nueva@x.io')).toEqual({ login: 'ana' });
  });
});

// ---------------------------------------------------------------- Gitea

describe('Gitea: periodo y fallos', () => {
  const src = ConfigSchema.parse({ sources: [{ type: 'gitea', host: 'git.example.com', owners: ['acme'] }] }).sources[0] as SourceOf<'gitea'>;
  const repo = { name: 'app', full_name: 'acme/app', owner: { login: 'acme' }, private: false, archived: false, fork: false };
  const env = { GITEA_TOKEN: 'tok-gitea-1234567' };
  it('cuenta un PR antiguo fusionado en el periodo', async () => {
    const srv = mockServer([
      [/orgs\/acme\/repos/, json([repo])],
      [/pulls\?/, json([{ number: 1, state: 'closed', merged: true, merged_at: '2026-02-01T00:00:00Z', closed_at: null, created_at: '2025-12-01T00:00:00Z', updated_at: '2026-02-01T00:00:00Z', user: { login: 'ana' } }])],
      [/./, json([])],
    ]);
    const res = await collectGitea(src, ctx({ env, fetch: srv.fetch, since: '2026-01-01T00:00:00Z' }));
    expect(res.events.get('gitea:git.example.com:ana')!.pulls).toHaveLength(1);
  });
  it('un 401 al leer las incidencias detiene la recolección', async () => {
    const srv = mockServer([[/orgs\/acme\/repos/, json([repo])], [/issues/, json({}, { status: 401 })], [/./, json([])]]);
    await expect(collectGitea(src, ctx({ env, fetch: srv.fetch }))).rejects.toThrow(/incidencias» de acme\/app/);
  });
});
