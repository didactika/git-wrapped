import { describe, expect, it } from 'vitest';
import { METRICS, type Stats } from '@git-wrapped/core';
import { draftsFromRaw, sameAdmin, validAdmin } from '../../../src/features/admin/sign-in/auth';
import { landing, recalledMode, rememberMode } from '../../../src/app/mode';
import {
  buildRows,
  excludeOps,
  filterRows,
  freshId,
  includeOps,
  likelyDuplicates,
  mergeOps,
  noFilters,
  parseAccount,
  sortRows,
} from '../../../src/features/admin/people/people';
import { applyOps } from '../../../src/features/admin/shared/ops';
import { openChangesPr } from '../../../src/features/admin/shared/pr';
import {
  blankBadge,
  builtinBadges,
  condToDraft,
  draftToCond,
  importRules,
  parseRulesFile,
  previewBadge,
  toRule,
  validateRule,
} from '../../../src/features/admin/studio/rules';
import { cadenceOf, listRuns, nextRun, parseCron, schedulesOf, stageOf } from '../../../src/features/admin/shared/runs';
import { demoConfigText, readRepoFile, rulesPath } from '../../../src/features/admin/shared/source';
import {
  change,
  healthNotes,
  heat,
  monthly,
  monthsOf,
  previous,
  rangesFor,
  ranking,
  topRepos,
  totals,
} from '../../../src/features/admin/shared/stats';
import type { IndexRow, SummaryRow } from '../../../src/data/site.types';

const S = (
  id: string,
  name: string,
  status: SummaryRow['status'],
  repos: SummaryRow['repos'],
  extra: Partial<SummaryRow> = {},
): SummaryRow => ({ id, name, status, first: '2024-01-01', last: '2026-12-01', prs: 5, reviews: 7, repos, ...extra });
const R = (months: Record<string, number>) => ({
  commits: Object.values(months).reduce((a, b) => a + b, 0),
  additions: 100,
  deletions: 40,
  months,
});
const rows: SummaryRow[] = [
  S('ana', 'Ana', 'activa', { api: R({ '2025-11': 10, '2025-12': 20, '2026-01': 30 }), web: R({ '2026-01': 5 }) }),
  S('bob', 'Bob', 'pasada', { api: R({ '2024-03': 8 }) }, { last: '2024-03-10' }),
  S('cy', 'Cy', 'puntual', { web: R({ '2026-02': 2 }) }),
];
const index: IndexRow[] = [
  {
    id: 'ana',
    name: 'Ana',
    login: 'ana',
    commits: 65,
    years: [2025, 2026],
    accounts: [{ platform: 'github', login: 'ana' }],
  },
  {
    id: 'bob',
    name: 'Bob',
    login: 'bob',
    commits: 8,
    years: [2024],
    accounts: [
      { platform: 'github', login: 'bob' },
      { platform: 'gitlab', host: 'gl.example.com', login: 'bob' },
    ],
  },
  { id: 'cy', name: 'Cy', commits: 2, years: [2026], accounts: [{ platform: 'github', login: 'cy' }] },
];

describe('dashboard figures', () => {
  const months = monthsOf(rows);
  it('lists the months and offers the ranges of the data', () => {
    expect(months).toEqual(['2024-03', '2025-11', '2025-12', '2026-01', '2026-02']);
    expect(rangesFor(months).map((r) => r.id)).toEqual(['last12', '2026', '2025', '2024', 'all']);
    expect(rangesFor([])).toEqual([{ id: 'all', from: null, to: null }]);
  });
  it('sums commits, people and repositories of a range', () => {
    const y = rangesFor(months).find((r) => r.id === '2026')!;
    expect(totals(rows, y)).toMatchObject({ commits: 37, people: 2, repos: 2, prs: 10, reviews: 14 });
    expect(totals(rows, { id: 'all', from: null, to: null }).commits).toBe(75);
  });
  it('finds the previous range and the change', () => {
    const y = rangesFor(months).find((r) => r.id === '2026')!;
    expect(previous(y, months)).toMatchObject({ from: '2025-01', to: '2025-12' });
    expect(previous({ id: 'all', from: null, to: null }, months)).toBeNull();
    expect(change(150, 100)).toBe(50);
    expect(change(5, 0)).toBeNull();
    expect(change(5, null)).toBeNull();
  });
  it('fills the months without activity and builds the heat map', () => {
    const m = monthly(rows, { id: 'x', from: '2025-11', to: '2026-02' }, months);
    expect(m.map((x) => x.commits)).toEqual([10, 20, 35, 2]);
    const h = heat(rows);
    expect(h.years).toEqual(['2026', '2025', '2024']);
    expect(h.cells['2026']?.[0]).toBe(35);
    expect(h.max).toBe(35);
  });
  it('ranks repositories and people without inventing anything', () => {
    const all = { id: 'all', from: null, to: null };
    expect(topRepos(rows, all)[0]).toEqual({ name: 'api', commits: 68, people: 2 });
    expect(ranking(rows, all).map((r) => r.id)).toEqual(['ana', 'bob', 'cy']);
  });
  it('raises notes only for facts of the instance, and none in a demo', () => {
    const base = {
      demo: false,
      encrypted: false,
      keyProxy: false,
      providers: 1,
      repository: 'o/r',
      generatedAt: '2026-12-01T00:00:00Z',
      people: 3,
      hasSummary: true,
      now: new Date('2026-12-28T00:00:00Z'),
      configReadable: true,
    };
    expect(healthNotes(base)).toEqual([]);
    expect(
      healthNotes({
        ...base,
        providers: 0,
        encrypted: true,
        repository: null,
        generatedAt: '2026-01-01T00:00:00Z',
      }).map((n) => n.id),
    ).toEqual(['linksOnly', 'noKeyProxy', 'staleSync', 'noRepo']);
    expect(healthNotes({ ...base, providers: 0 }).map((n) => n.id)).toEqual(['noProviders']);
    expect(
      healthNotes({ ...base, providers: 0, encrypted: true, keyProxy: true, personalLinks: false }).map((n) => n.id),
    ).toEqual(['noProviders']);
    expect(
      healthNotes({ ...base, demo: true, providers: 0, encrypted: true, repository: null }).map((n) => [n.id, n.tone]),
    ).toEqual([['demo', 'info']]);
  });
});

describe('people list', () => {
  const r12 = { id: 'all', from: null, to: null };
  const all = buildRows(index, rows, r12, ['2026-01', '2026-02']);
  it('joins the index and the summary', () => {
    expect(all.map((p) => [p.id, p.commits, p.repos.length])).toEqual([
      ['ana', 65, 2],
      ['bob', 8, 1],
      ['cy', 2, 1],
    ]);
    expect(all[0]?.spark).toEqual([35, 0]);
    expect(all[0]?.byYear).toEqual({ 2025: 30, 2026: 35 });
  });
  it('filters by text, status, accounts, activity and repository', () => {
    const now = new Date('2026-12-28T00:00:00Z');
    const f = (p: object) => filterRows(all, { ...noFilters(), ...p }, now).map((x) => x.id);
    expect(f({ q: 'ANA' })).toEqual(['ana']);
    expect(f({ q: 'gl.example' })).toEqual([]);
    expect(f({ q: 'bob' })).toEqual(['bob']);
    expect(f({ status: new Set(['pasada']) })).toEqual(['bob']);
    expect(f({ accounts: 'several' })).toEqual(['bob']);
    expect(f({ accounts: 'gitlab' })).toEqual(['bob']);
    expect(f({ activity: 'recent' })).toEqual(['ana', 'cy']);
    expect(f({ activity: 'quiet' })).toEqual(['bob']);
    expect(f({ repo: 'web' })).toEqual(['ana', 'cy']);
    expect(filterRows(all, { ...noFilters(), pending: 'changed' }, now, new Set(['cy'])).map((x) => x.id)).toEqual([
      'cy',
    ]);
  });
  it('sorts in both directions, ties by name', () => {
    expect(sortRows(all, 'commits', -1, 'en').map((p) => p.id)).toEqual(['ana', 'bob', 'cy']);
    expect(sortRows(all, 'name', -1, 'en').map((p) => p.id)).toEqual(['cy', 'bob', 'ana']);
    expect(sortRows(all, 'status', 1, 'en').map((p) => p.id)).toEqual(['ana', 'bob', 'cy']);
  });
  it('reads accounts as people write them', () => {
    expect(parseAccount('@octocat', 'github')).toEqual({ ok: true, account: { platform: 'github', login: 'octocat' } });
    expect(parseAccount('https://github.com/octocat/', 'gitlab')).toEqual({
      ok: true,
      account: { platform: 'github', login: 'octocat' },
    });
    expect(parseAccount('https://gl.example.com/ana', 'github')).toEqual({
      ok: true,
      account: { platform: 'gitlab', host: 'gl.example.com', login: 'ana' },
    });
    expect(parseAccount('ana', 'gitlab', 'GL.example.com')).toEqual({
      ok: true,
      account: { platform: 'gitlab', host: 'gl.example.com', login: 'ana' },
    });
    expect(parseAccount('ana', 'gitlab')).toEqual({ ok: true, account: { platform: 'gitlab', login: 'ana' } });
    expect(parseAccount('', 'github')).toEqual({ ok: false, reason: 'empty' });
    expect(parseAccount('not valid!', 'github')).toEqual({ ok: false, reason: 'format' });
    expect(parseAccount('ana', 'gitlab', 'bad host')).toEqual({ ok: false, reason: 'host' });
  });
  it('makes safe free identifiers and finds likely duplicates', () => {
    expect(freshId('María José', ['maria-jose'])).toBe('maria-jose-2');
    expect(freshId('???', [])).toMatch(/^[a-z0-9-]+$/);
    const dup = likelyDuplicates([...all, { ...all[2]!, id: 'cy2', accounts: [{ platform: 'gitlab', login: 'cy' }] }]);
    expect(dup.map(([a, b]) => `${a.id}+${b.id}`)).toEqual(['cy+cy2']);
  });
  it('writes the changes of leaving out, bringing back and merging', () => {
    expect(excludeOps(all[0]!)).toEqual([{ k: 'add', file: 'config', key: 'exclude', value: 'ana' }]);
    expect(includeOps(['ana'])[0]?.k).toBe('del');
    const ops = mergeOps(all[0]!, all[1]!, new Set(['bob']), 'Ana B');
    expect(ops[0]).toMatchObject({
      k: 'upsert',
      key: 'people',
      id: 'ana',
      value: {
        name: 'Ana B',
        accounts: [
          { platform: 'github', login: 'ana' },
          { platform: 'github', login: 'bob' },
          { platform: 'gitlab', host: 'gl.example.com', login: 'bob' },
        ],
      },
    });
    expect(ops[1]).toEqual({ k: 'drop', file: 'config', key: 'people', id: 'bob' });
    expect(mergeOps(all[0]!, all[2]!, new Set()).length).toBe(1);
  });
});

describe('rules editor', () => {
  const stats = (o: Partial<Record<string, number>>) =>
    ({ 'volume.commits': 10, 'streak.longest': 0, trivia: {}, ...o }) as unknown as Stats;
  it('turns conditions into drafts and back, keeping what it cannot show', () => {
    const c = { all: [{ metric: 'streak', gte: 14 }, { trivia: 'sunday' }] } as never;
    expect(draftToCond(condToDraft(c))).toEqual(c);
    // One level of groups is shown; anything deeper is not, and is kept as it is.
    const grouped = { any: [{ all: [{ metric: 'streak', gte: 1 }] }, { metric: 'commits', gte: 2 }] } as never;
    expect(condToDraft(grouped).raw).toBeUndefined();
    expect(draftToCond(condToDraft(grouped))).toEqual(grouped);
    const odd = { any: [{ all: [{ any: [{ metric: 'streak', gte: 1 }] }] }, { metric: 'commits', gte: 2 }] } as never;
    const d = condToDraft(odd);
    expect(d.raw).toEqual(odd);
    expect(draftToCond(d)).toEqual(odd);
    expect(draftToCond({ mode: 'all', items: [] })).toBeNull();
  });
  it('validates a rule field by field', () => {
    const b = { ...blankBadge(), id: 'night-shift', name: { en: 'Night shift' } };
    expect(validateRule(b)).toEqual({});
    expect(validateRule({ ...b, id: 'Night Shift' })).toEqual({ id: true });
    expect(validateRule(b, new Set(['night-shift']))).toEqual({ idTaken: true });
    expect(validateRule({ ...b, name: { en: ' ' } })).toEqual({ name: true });
    expect(
      validateRule({
        ...b,
        when: { mode: 'all', items: [{ type: 'metric', metric: 'streak', op: 'gte', value: '' }] },
      }),
    ).toEqual({ number: true });
    expect(validateRule({ ...b, when: { mode: 'all', items: [] } })).toEqual({ condition: true });
    expect(toRule(b)).toMatchObject({
      id: 'night-shift',
      icon: 'star',
      rarity: 'auto',
      name: { en: 'Night shift' },
      when: { metric: 'commits', gte: 100 },
    });
  });
  it('previews who would earn a badge and counts who lacks the data', () => {
    const b = {
      ...blankBadge(),
      id: 'x',
      name: { en: 'x' },
      when: {
        mode: 'all' as const,
        items: [{ type: 'metric' as const, metric: 'streak' as const, op: 'gte' as const, value: '14' }],
      },
    };
    const people = [
      { id: 'a', name: 'A', stats: stats({ 'streak.longest': 20 }) },
      { id: 'b', name: 'B', stats: stats({ 'streak.longest': 3 }) },
      { id: 'c', name: 'C', stats: stats({ 'streak.longest': 15 }) },
    ];
    const p = previewBadge(b, people);
    expect(p.won.map((x) => x.id)).toEqual(['a', 'c']);
    expect(p.rarity).toBe(0);
    expect(
      previewBadge(
        { ...b, when: { mode: 'all', items: [{ type: 'metric', metric: 'cups', op: 'gte', value: '1' }] } },
        [{ id: 'a', name: 'A', stats: stats({}) }],
      ).unknown,
    ).toBe(1);
  });
  it('knows every metric and the built-in badges', () => {
    expect(builtinBadges().length).toBeGreaterThan(15);
    expect(Object.keys(METRICS).length).toBeGreaterThan(25);
  });
  it('reads and imports a rules file', () => {
    expect(parseRulesFile('badges:\n  - id: a\narchetypes: []\n')).toMatchObject({
      ok: true,
      file: { badges: [{ id: 'a' }], archetypes: [] },
    });
    expect(parseRulesFile('a: [')).toEqual({ ok: false });
    expect(parseRulesFile('- 1')).toEqual({ ok: false });
    expect(parseRulesFile('')).toMatchObject({ ok: true });
    const r = importRules(
      'badges:\n  - { id: night, icon: moon, rarity: 1, name: { en: Night }, when: { metric: nightPct, gte: 40 } }\n  - { id: Bad Id, icon: moon, when: { metric: nightPct, gte: 1 } }\n',
      new Set(['badges:night']),
    );
    expect(r.ok && r.items.map((i) => [i.draft.id, Object.keys(i.problems).length > 0, i.exists])).toEqual([
      ['night', false, true],
      ['Bad Id', true, false],
    ]);
  });
});

describe('workflow schedule and runs', () => {
  it('reads the cron of a workflow file', () => {
    expect(schedulesOf('on:\n  schedule: [{ cron: "0 5 * * 1" }]\n  workflow_dispatch:\n')).toEqual(['0 5 * * 1']);
    expect(schedulesOf('on: push\n')).toEqual([]);
    expect(schedulesOf('a: [')).toEqual([]);
  });
  it('explains the cadence and finds the next run', () => {
    expect(cadenceOf('0 5 * * 1')).toEqual({ kind: 'weekly', hour: 5, minute: 0, dow: 1 });
    expect(cadenceOf('30 6 1 * *')).toEqual({ kind: 'monthly', hour: 6, minute: 30, dom: 1 });
    expect(cadenceOf('0 5 * * *').kind).toBe('daily');
    expect(cadenceOf('*/15 * * * *').kind).toBe('custom');
    expect(cadenceOf('nonsense').kind).toBe('custom');
    expect(nextRun('0 5 * * 1', new Date('2026-12-28T04:00:00Z'))?.toISOString()).toBe('2026-12-28T05:00:00.000Z');
    expect(nextRun('0 5 * * 1', new Date('2026-12-28T06:00:00Z'))?.toISOString()).toBe('2027-01-04T05:00:00.000Z');
    expect(nextRun('0 5 1 * *', new Date('2026-12-28T06:00:00Z'))?.toISOString()).toBe('2027-01-01T05:00:00.000Z');
    expect(nextRun('0 5 31 2 *', new Date('2026-12-28T06:00:00Z'))).toBeNull();
    expect(parseCron('61 * * * *')).toBeNull();
  });
  it('reads the runs and their stage', async () => {
    const f = (async () =>
      new Response(
        JSON.stringify({
          workflow_runs: [
            {
              id: 1,
              run_number: 7,
              status: 'completed',
              conclusion: 'success',
              event: 'schedule',
              created_at: 'a',
              updated_at: 'b',
              html_url: 'https://github.com/o/r/actions/runs/1',
              actor: { login: 'ana' },
            },
            {
              id: 2,
              run_number: 8,
              status: 'in_progress',
              conclusion: null,
              event: 'workflow_dispatch',
              created_at: 'a',
              updated_at: 'b',
              html_url: 'javascript:alert(1)',
            },
          ],
        }),
      )) as unknown as typeof fetch;
    const r = await listRuns('o/r', 'wrapped.yml', 't', f);
    expect(r.ok && r.runs.map((x) => [x.number, stageOf(x), x.url])).toEqual([
      [7, 'success', 'https://github.com/o/r/actions/runs/1'],
      [8, 'running', ''],
    ]);
    expect(await listRuns('../x', 'wrapped.yml', 't', f)).toEqual({ ok: false, reason: 'notfound' });
    expect(
      await listRuns(
        'o/r',
        'wrapped.yml',
        't',
        (async () => new Response('', { status: 403 })) as unknown as typeof fetch,
      ),
    ).toEqual({ ok: false, reason: 'forbidden' });
    expect(stageOf({ status: 'completed', conclusion: 'failure' })).toBe('failed');
    expect(stageOf({ status: 'queued', conclusion: null })).toBe('queued');
  });
});

describe('reading the configuration of the repository', () => {
  it('decodes the file, tells a missing one from an unreadable one, and never sends a token that was not given', async () => {
    let auth: string | undefined;
    const ok = (async (_u: string, i?: RequestInit) => {
      auth = (i?.headers as Record<string, string>).Authorization;
      return new Response(
        JSON.stringify({ content: Buffer.from('title: ñ\n').toString('base64'), sha: 's', encoding: 'base64' }),
      );
    }) as unknown as typeof fetch;
    expect(await readRepoFile('o/r', 'config/wrapped.yml', '', ok)).toMatchObject({
      state: 'ready',
      text: 'title: ñ\n',
      origin: 'repo',
    });
    expect(auth).toBeUndefined();
    await readRepoFile('o/r', 'a.yml', 'tok', ok);
    expect(auth).toBe('Bearer tok');
    const nf = (async () => new Response('', { status: 404 })) as unknown as typeof fetch;
    expect(await readRepoFile('o/r', 'a.yml', 'tok', nf)).toEqual({ state: 'missing' });
    expect(await readRepoFile('o/r', 'a.yml', '', nf)).toEqual({ state: 'unavailable', reason: 'notfound' });
    expect(await readRepoFile(null, 'a.yml', '', ok)).toEqual({ state: 'unavailable', reason: 'norepo' });
    expect(await readRepoFile('o/r', '../a.yml', '', ok)).toEqual({ state: 'unavailable', reason: 'norepo' });
    expect(
      await readRepoFile('o/r', 'a.yml', '', (async () => {
        throw new Error('x');
      }) as unknown as typeof fetch),
    ).toEqual({ state: 'unavailable', reason: 'network' });
  });
  it('finds the rules file next to the configuration and writes a valid demo file', () => {
    expect(rulesPath('config/wrapped.yml', undefined)).toBe('config/rules.yml');
    expect(rulesPath('config/wrapped.yml', './extra/r.yml')).toBe('config/extra/r.yml');
    expect(rulesPath('wrapped.yml', '../../etc/passwd')).toBe('rules.yml');
    expect(rulesPath('config/wrapped.yml', '/abs.yml')).toBe('config/rules.yml');
    expect(demoConfigText({ title: 'T', languages: ['en'], timezone: 'UTC', publishOn: null })).toContain('title: T');
  });
});

describe('sign-in drafts and administrators', () => {
  it('reads the section of the file with its short forms and hidden providers', () => {
    const d = draftsFromRaw({
      github: { client_id: 'g', proxy: 'https://p.test' },
      providers: [
        { type: 'gitlab', host: 'GL.test/', client_id: 'c', visible: false, order: 5 },
        { type: 'github', label: 'GH', client_id: 'h', proxy: 'https://q.test' },
      ],
      key_proxy: 'x',
    });
    expect(d.map((x) => [x.type, x.host, x.clientId, x.visible])).toEqual([
      ['github', '', 'g', true],
      ['github', '', 'h', true],
      ['gitlab', 'gl.test', 'c', false],
    ]);
    expect(draftsFromRaw(null)).toEqual([]);
    expect(draftsFromRaw('x')).toEqual([]);
  });
  it('validates the names of administrators', () => {
    expect(validAdmin('bitbucket.org/557058:c0b72ad0-1cb5')).toBe(true);
    expect(validAdmin('dev.azure.com/ana@example.com')).toBe(true);
    expect(validAdmin('ana@example.com')).toBe(false);
    expect(validAdmin('ana')).toBe(true);
    expect(validAdmin('gitlab.example.com/ana')).toBe(true);
    expect(validAdmin('a b')).toBe(false);
    expect(validAdmin('-x')).toBe(false);
    expect(validAdmin('x/')).toBe(false);
    expect(sameAdmin('Ana', 'ana')).toBe(true);
  });
});

describe('the side the visitor lands on', () => {
  it('goes to the dashboard unless the last choice was the Wrapped, and remembers it', () => {
    expect(landing(['person', 'admin'], null)).toBe('#/admin');
    expect(landing(['person', 'admin'], 'admin')).toBe('#/admin');
    expect(landing(['person', 'admin'], 'person')).toBe('#/home');
    expect(landing(['person'], 'admin')).toBe('#/home');
    expect(landing(['admin'], 'person')).toBe('#/admin');
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(recalledMode(store)).toBeNull();
    rememberMode('person', store);
    expect(recalledMode(store)).toBe('person');
    mem.set('gw:mode', 'hacker');
    expect(recalledMode(store)).toBeNull();
    expect(() =>
      rememberMode('admin', {
        setItem: () => {
          throw new Error('full');
        },
      }),
    ).not.toThrow();
  });
});

describe('pull request with several files', () => {
  it('reads again, writes each changed file on one branch and never merges', async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    const f = (async (u: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ url: u, method, body: init?.body as string | undefined });
      if (u.endsWith('/repos/o/r')) return new Response(JSON.stringify({ default_branch: 'main' }));
      if (u.includes('/git/ref/heads/main')) return new Response(JSON.stringify({ object: { sha: 'abc' } }));
      if (u.includes('/contents/config/wrapped.yml') && method === 'GET')
        return new Response(JSON.stringify({ content: btoa('title: T\nexclude: []\n'), sha: 'fs' }));
      if (u.includes('/contents/config/rules.yml') && method === 'GET') return new Response('', { status: 404 });
      if (u.endsWith('/git/refs')) return new Response('{}', { status: 201 });
      if (u.includes('/contents/')) return new Response('{}', { status: 200 });
      return new Response(JSON.stringify({ html_url: 'https://github.com/o/r/pull/3' }), { status: 201 });
    }) as unknown as typeof fetch;
    const ops: Op[] = [
      { k: 'add', file: 'config', key: 'exclude', value: 'bot' },
      { k: 'upsert', file: 'rules', key: 'badges', id: 'n', value: { id: 'n' } },
    ];
    const r = await openChangesPr({
      token: 't',
      repository: 'o/r',
      files: [
        { file: 'config', path: 'config/wrapped.yml' },
        { file: 'rules', path: 'config/rules.yml' },
      ],
      ops,
      title: 'T',
      body: 'B',
      branch: 'br',
      fetch: f,
    });
    expect(r).toEqual({ ok: true, url: 'https://github.com/o/r/pull/3' });
    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts).toHaveLength(2);
    expect(atob(JSON.parse(puts[0]!.body!).content)).toContain('bot');
    expect(JSON.parse(puts[0]!.body!).sha).toBe('fs');
    expect(JSON.parse(puts[1]!.body!).sha).toBeUndefined();
    expect(calls.some((c) => /merge/.test(c.url))).toBe(false);
  });
  it('does nothing when the changes leave the files as they are, and refuses odd paths', async () => {
    const f = (async (u: string) =>
      u.endsWith('/repos/o/r')
        ? new Response(JSON.stringify({ default_branch: 'main' }))
        : u.includes('/git/ref')
          ? new Response(JSON.stringify({ object: { sha: 'a' } }))
          : new Response(
              JSON.stringify({ content: btoa('exclude:\n  - bot\n'), sha: 's' }),
            )) as unknown as typeof fetch;
    expect(
      await openChangesPr({
        token: 't',
        repository: 'o/r',
        files: [{ file: 'config', path: 'c.yml' }],
        ops: [{ k: 'add', file: 'config', key: 'exclude', value: 'bot' }],
        title: '',
        body: '',
        branch: 'b',
        fetch: f,
      }),
    ).toEqual({ ok: false, reason: 'nochange' });
    expect(
      await openChangesPr({
        token: 't',
        repository: 'o/r',
        files: [{ file: 'config', path: '../c.yml' }],
        ops: [],
        title: '',
        body: '',
        branch: 'b',
        fetch: f,
      }),
    ).toEqual({ ok: false, reason: 'notfound' });
  });
});
import type { Op } from '../../../src/features/admin/shared/ops';

describe('providers of other platforms in the administration area', () => {
  it('keeps the kind, the server, the service and the tenant of each one', () => {
    const d = draftsFromRaw({
      providers: [
        { type: 'gitea', host: 'git.example.com', client_id: 'a', proxy: 'https://p.test' },
        { type: 'codeberg', client_id: 'b' },
        { type: 'bitbucket', client_id: 'c', proxy: 'https://p.test' },
        { type: 'azure-devops', client_id: 'd', tenant: 'common' },
      ],
    });
    expect(d.map((x) => [x.type, x.host, x.proxy, x.tenant])).toEqual([
      ['gitea', 'git.example.com', 'https://p.test', undefined],
      ['codeberg', 'codeberg.org', '', undefined],
      ['bitbucket', '', 'https://p.test', undefined],
      ['azure-devops', '', '', 'common'],
    ]);
  });
});

describe('accounts do not lose the data the site does not publish', () => {
  const yaml =
    'people:\n  - { id: ana, name: Ana, accounts: [ { platform: github, login: ana } ] }\n  - { id: an2, name: Ana, accounts: [ { platform: azure-devops, login: ana@x.io, tenant: aaaaaaaa-0000-0000-0000-000000000001, subject: bbbbbbbb-0000-0000-0000-000000000002 } ] }\n';
  it('merging two people keeps the tenant and subject of Azure DevOps', () => {
    const accounts = [
      { platform: 'github', login: 'ana' },
      { platform: 'azure-devops', login: 'ana@x.io' },
    ];
    const out = applyOps(
      yaml,
      [
        { k: 'upsert', file: 'config', key: 'people', id: 'ana', value: { id: 'ana', name: 'Ana', accounts } },
        { k: 'drop', file: 'config', key: 'people', id: 'an2' },
      ],
      'config',
    );
    expect(out).toContain('bbbbbbbb-0000-0000-0000-000000000002');
    expect(out).toContain('aaaaaaaa-0000-0000-0000-000000000001');
    expect(out).not.toContain('an2');
  });
});

describe('the numeric identifier of an account when the person is edited', () => {
  const yaml =
    'people:\n  - { id: ana, name: Ana, accounts: [ { platform: github, host: github.com, login: Ana, id: 101 }, { platform: gitlab, host: gitlab.example.com, login: ana, id: 202 } ] }\n';
  const write = (accounts: object[]) =>
    applyOps(
      yaml,
      [{ k: 'upsert', file: 'config', key: 'people', id: 'ana', value: { id: 'ana', name: 'Ana', accounts } }],
      'config',
    );
  const ids = (text: string) => [...text.matchAll(/\bid: (\d+)/g)].map((m) => m[1]);

  it('is kept on the same account, even if written without the default server or with other capitals', () => {
    expect(
      ids(
        write([
          { platform: 'github', login: 'ana' },
          { platform: 'gitlab', host: 'gitlab.example.com', login: 'ana' },
        ]),
      ),
    ).toEqual(['101', '202']);
  });
  it('does not move to an account with another platform, server or name', () => {
    for (const account of [
      { platform: 'gitlab', login: 'ana' },
      { platform: 'github', host: 'ghe.example.com', login: 'ana' },
      { platform: 'github', login: 'ana2' },
      { platform: 'gitlab', host: 'otro.example.org', login: 'ana' },
    ]) {
      expect(ids(write([account])), JSON.stringify(account)).toEqual([]);
    }
  });
});
