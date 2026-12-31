import { describe, expect, it } from 'vitest';
import { checkConfig, checkSettings, noticeLinks, noticeText, parseConfig, yearsToWaitFor } from '@git-wrapped/core';
import { parse } from 'yaml';
import { notify } from '../../src/commands/notify';

const BASE = 'years: { open: [], automatic_from: 2026 }\nlanguages: [es, en]\n';
const CHANNELS =
  'notifications:\n  site_url: https://wrapped.example.org/\n  channels:\n    - type: github-issue\n      repository: team/notices\n    - type: webhook\n';
const ON = 'notify: { enabled: true }\n';
const env = { GITHUB_TOKEN: 'ghs_synthetic', WRAPPED_WEBHOOK_URL: 'https://hooks.example.org/T000/secret-part' };
const BOT = 'github-actions[bot]';

interface Issue {
  number: number;
  body: string;
  user: { login: string };
  comments: { body: string; user: { login: string } }[];
}

/** A repository and a webhook kept in memory. */
function fake(o: { installed?: string; viewer?: string; author?: string; failList?: boolean } = {}) {
  const issues: Issue[] = [];
  const calls: string[] = [];
  const hooks: string[] = [];
  const author = o.author ?? BOT;
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    calls.push(`${method} ${url.host}${url.pathname}`);
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
    const body = init?.body ? (JSON.parse(String(init.body)) as { body?: string; text?: string }) : {};
    if (url.host === 'hooks.example.org') {
      hooks.push(body.text!);
      return json({});
    }
    if (url.pathname === '/installation/repositories')
      return json({ repositories: [{ full_name: o.installed ?? 'team/notices' }] });
    if (url.pathname === '/graphql') return json({ data: { viewer: { login: o.viewer ?? BOT } } });
    const lock = /\/issues\/(\d+)\/lock$/.exec(url.pathname);
    if (lock) return new Response(null, { status: 204 });
    const comments = /\/issues\/(\d+)\/comments$/.exec(url.pathname);
    if (comments) {
      const issue = issues[Number(comments[1]) - 1]!;
      if (method === 'GET') return json(issue.comments);
      const made = { body: body.body!, user: { login: author } };
      issue.comments.push(made);
      return json(made, 201);
    }
    if (method === 'GET') return o.failList ? json({}, 500) : json(issues);
    const made: Issue = { number: issues.length + 1, body: body.body!, user: { login: author }, comments: [] };
    issues.push(made);
    return json(made, 201);
  }) as typeof fetch;
  return { f, issues, calls, hooks };
}

async function run(
  yaml: string,
  day: string,
  world: { f: typeof fetch } = fake(),
  extra: { dryRun?: boolean; env?: Record<string, string> } = {},
) {
  const lines: string[] = [];
  await notify(parseConfig(yaml), {
    fetch: world.f,
    env: extra.env ?? env,
    dryRun: extra.dryRun,
    now: new Date(`${day}T12:00:00Z`),
    log: (m) => lines.push(m),
  });
  return lines.join('\n');
}

describe('notices', () => {
  it.each([
    ['without a configuration', BASE + ON],
    ['with the switch off', BASE + CHANNELS],
    ['with the switch written as off', `${BASE}${CHANNELS}notify: { enabled: false }\n`],
  ])('contacts nobody %s', async (_name, yaml) => {
    const world = fake();
    expect(await run(yaml, '2027-01-02', world)).toContain('nothing is sent');
    expect(world.calls).toEqual([]);
  });

  it('makes an issue for a closed year, announces it once when it opens and never one that was open at the start', async () => {
    const world = fake();
    const yaml = BASE + CHANNELS + ON;
    await run(yaml, '2026-12-01', world);
    expect(world.issues.map((i) => i.body)).toEqual([expect.stringContaining('<!-- git-wrapped:thread:2026 -->')]);
    expect(world.issues[0]!.comments).toEqual([]);
    expect(world.hooks).toEqual([]);
    await run(yaml, '2027-01-01', world);
    await run(yaml, '2027-01-02', world);
    expect(world.issues[0]!.comments).toHaveLength(1);
    // Both languages of the instance, one line each.
    expect(world.hooks).toEqual([noticeText(['es', 'en'], 2026, 'https://wrapped.example.org/').open]);
    expect(world.hooks[0]!.split('\n')).toEqual([
      expect.stringContaining('2026'),
      'Your Wrapped 2026 is open: https://wrapped.example.org/',
    ]);
    const late = fake();
    await run(yaml, '2027-06-01', late);
    expect(late.issues.map((i) => i.body)).toEqual([expect.stringContaining('thread:2027')]);
    expect(late.hooks).toEqual([]);
  });

  it('announces up to seven days after the opening day, and never later', async () => {
    const yaml = BASE + CHANNELS + ON;
    for (const [day, sent] of [
      ['2027-01-08', 1],
      ['2027-01-09', 0],
      ['2027-03-01', 0],
    ] as const) {
      const world = fake();
      await run(yaml, '2026-12-01', world);
      // Off when the year opened, on again on `day`.
      await run(BASE + CHANNELS, '2027-01-01', world);
      await run(yaml, day, world);
      expect(world.hooks, day).toHaveLength(sent);
      expect(world.issues[0]!.comments, day).toHaveLength(sent);
    }
    expect(await run(yaml, '2027-01-09', fake(), { dryRun: true })).toContain('no notice is due');
  });

  it.each(['github-actions', 'github-actions[bot]'])(
    'knows its own issues when the platform reports the identity as %s',
    async (viewer) => {
      const world = fake({ viewer });
      await run(BASE + CHANNELS + ON, '2026-12-01', world);
      await run(BASE + CHANNELS + ON, '2027-01-01', world);
      await run(BASE + CHANNELS + ON, '2027-01-02', world);
      // The one of 2026 and the one made for 2027, neither twice.
      expect(world.issues).toHaveLength(2);
      expect(world.hooks).toHaveLength(1);
    },
  );

  it('does not take a person named as the App for the App', async () => {
    const world = fake({ author: 'github-actions' });
    await expect(run(BASE + CHANNELS + ON, '2026-12-01', world)).rejects.toThrow('expected identity');
    expect(world.hooks).toEqual([]);
  });

  it('leaves a year out', async () => {
    const world = fake();
    await run(BASE + CHANNELS + ON, '2026-12-01', world);
    await run(`${BASE}${CHANNELS}notify: { enabled: true, except_years: [2026] }\n`, '2027-01-02', world);
    expect(world.issues[0]!.comments).toEqual([]);
    expect(world.hooks).toEqual([]);
    expect(
      yearsToWaitFor(
        parseConfig(`${BASE}notify: { enabled: true, except_years: [2026] }`),
        new Date('2026-12-01T00:00:00Z'),
      ),
    ).toEqual([]);
  });

  it('ignores a mark written by somebody else', async () => {
    const world = fake();
    await run(BASE + CHANNELS + ON, '2026-12-01', world);
    world.issues[0]!.comments.push({ body: '<!-- git-wrapped:open:2026 -->', user: { login: 'someone' } });
    await run(BASE + CHANNELS + ON, '2027-01-02', world);
    expect(world.hooks).toHaveLength(1);
  });

  it.each([
    ['the repository is not one of the token', { installed: 'team/other' }],
    ['the record cannot be read', { failList: true }],
  ])('sends nothing when %s', async (_name, options) => {
    const world = fake(options);
    await expect(run(BASE + CHANNELS + ON, '2026-12-01', world)).rejects.toThrow('Not every notice');
    expect(world.issues).toEqual([]);
    expect(world.hooks).toEqual([]);
  });

  it('sends nothing to the webhook when the record was not written by the expected identity', async () => {
    const world = fake();
    await run(BASE + CHANNELS + ON, '2026-12-01', world);
    const issues = world.issues;
    const other = fake({ author: 'a-person' });
    other.issues.push(...issues);
    await expect(run(BASE + CHANNELS + ON, '2027-01-02', other)).rejects.toThrow('expected identity');
    expect(other.hooks).toEqual([]);
  });

  it('prints in a dry run without contacting anybody', async () => {
    const world = fake();
    const out = await run(BASE + CHANNELS + ON, '2027-01-02', world, { dryRun: true, env: {} });
    expect(world.calls).toEqual([]);
    expect(out).toContain('GitHub team/notices');
    expect(out).toContain('Your Wrapped 2026 is open: https://wrapped.example.org/');
  });

  it('names no credential in a failure', async () => {
    const world = fake();
    await run(BASE + CHANNELS + ON, '2026-12-01', world);
    const failing = (async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).startsWith('https://hooks.')) throw new Error(`cannot connect to ${String(url)}`);
      return world.f(url, init);
    }) as typeof fetch;
    const error = await run(BASE + CHANNELS + ON, '2027-01-02', { ...world, f: failing }).catch(
      (e: Error) => e.message,
    );
    expect(error).toContain('webhook: it cannot be reached');
    expect(error).not.toMatch(/secret-part|ghs_synthetic/);
  });
});

const GITLAB =
  'notifications:\n  site_url: https://wrapped.example.org/\n  channels:\n    - type: gitlab-issue\n      host: gitlab.example.com\n      project: group/notices\n    - type: webhook\n';
const BOT_ID = 77;

interface Note {
  body: string;
  author: { id: number };
}
interface GitlabIssue {
  iid: number;
  description: string;
  author: { id: number };
  notes: Note[];
}
interface GitlabWorld {
  username?: string;
  level?: number;
  author?: number;
  answer?: (path: string, method: string) => Response | undefined;
}

/** A GitLab project and a webhook kept in memory. */
function fakeGitlab(o: GitlabWorld = {}) {
  const issues: GitlabIssue[] = [];
  const writes: string[] = [];
  const hooks: string[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
    const body = init?.body
      ? (JSON.parse(String(init.body)) as { body?: string; text?: string; description?: string })
      : {};
    if (url.host === 'hooks.example.org') {
      hooks.push(body.text!);
      return json({});
    }
    const special = o.answer?.(url.pathname, method);
    if (special) return special;
    if (method !== 'GET') writes.push(url.pathname);
    const author = { id: o.author ?? BOT_ID };
    if (url.pathname === '/api/v4/user') return json({ id: BOT_ID, username: o.username ?? 'project_12_bot_0a1b' });
    const at = '/api/v4/projects/group%2Fnotices';
    if (url.pathname === `${at}/members/all/${BOT_ID}`)
      return o.level === 0 ? json({}, 404) : json({ access_level: o.level ?? 20 });
    const notes = /\/issues\/(\d+)\/notes$/.exec(url.pathname);
    if (notes) {
      const issue = issues[Number(notes[1]) - 1]!;
      if (method === 'GET') return json(issue.notes);
      const made = { body: body.body!, author };
      issue.notes.push(made);
      return json(made, 201);
    }
    if (url.pathname !== `${at}/issues`) return json({}, 404);
    if (method === 'GET') return json(issues);
    const made = { iid: issues.length + 1, description: body.description!, author, notes: [] };
    issues.push(made);
    return json(made, 201);
  }) as typeof fetch;
  return { f, issues, writes, hooks };
}

describe('notices on GitLab', () => {
  const yaml = BASE + GITLAB + ON;
  const tokens = { GITLAB_NOTIFY_TOKEN: 'glpat-synthetic', WRAPPED_WEBHOOK_URL: env.WRAPPED_WEBHOOK_URL };
  const go = (day: string, world: ReturnType<typeof fakeGitlab>) => run(yaml, day, world, { env: tokens });

  it('makes the issue of a year and announces it once', async () => {
    const world = fakeGitlab();
    await go('2026-12-01', world);
    await go('2027-01-01', world);
    await go('2027-01-02', world);
    // The year after it has its own issue already, still with nothing on it.
    expect(world.issues.map((i) => i.description)).toEqual([
      expect.stringContaining('<!-- git-wrapped:thread:2026 -->'),
      expect.stringContaining('<!-- git-wrapped:thread:2027 -->'),
    ]);
    expect(world.issues[0]!.notes.map((n) => n.body)).toEqual([
      expect.stringContaining('<!-- git-wrapped:open:2026 -->'),
    ]);
    expect(world.hooks).toHaveLength(1);
  });

  it.each([
    ['the token is that of a person', { username: 'ana-prueba' }, 'not a project or group access token'],
    ['it has no member in the project', { level: 0 }, 'it answered 404'],
    ['its role is too low', { level: 5 }, 'role of the token cannot be verified'],
  ])('writes nothing when %s', async (_name, options, message) => {
    const world = fakeGitlab(options);
    await expect(go('2026-12-01', world)).rejects.toThrow(message);
    expect(world.writes).toEqual([]);
  });

  it('accepts a group access token', async () => {
    const world = fakeGitlab({ username: 'group_3_bot_9f' });
    await go('2026-12-01', world);
    expect(world.issues).toHaveLength(1);
  });

  it('counts only its own marks', async () => {
    const world = fakeGitlab();
    world.issues.push({ iid: 1, description: '<!-- git-wrapped:thread:2026 -->', author: { id: 5 }, notes: [] });
    await go('2026-12-01', world);
    expect(world.issues).toHaveLength(2);
    world.issues[1]!.notes.push({ body: '<!-- git-wrapped:open:2026 -->', author: { id: 5 } });
    await go('2027-01-02', world);
    expect(world.hooks).toHaveLength(1);
    expect(world.issues[0]!.notes).toEqual([]);
  });

  it.each([0, 1])('announces once with two issues of one year, wherever the notice already is (%i)', async (marked) => {
    const world = fakeGitlab();
    for (const iid of [1, 2])
      world.issues.push({ iid, description: '<!-- git-wrapped:thread:2026 -->', author: { id: BOT_ID }, notes: [] });
    await go('2027-01-01', world);
    // The third is the one made for 2027.
    expect(world.issues.map((i) => i.notes.length)).toEqual([1, 0, 0]);
    expect(world.hooks).toHaveLength(1);
    const other = fakeGitlab();
    other.issues.push(...world.issues.map((i) => ({ ...i, notes: [] as Note[] })));
    other.issues[marked]!.notes.push({ body: '<!-- git-wrapped:open:2026 -->', author: { id: BOT_ID } });
    await go('2027-01-02', other);
    expect(other.writes).toEqual([]);
    expect(other.hooks).toEqual([]);
  });

  it.each([
    ['an error', () => new Response('glpat-synthetic', { status: 500 }), 'it answered 500'],
    [
      'a redirection',
      () => new Response(null, { status: 302, headers: { location: 'https://elsewhere.example/' } }),
      'it answered 302',
    ],
    ['something that is not JSON', () => new Response('<html>', { status: 200 }), 'the answer cannot be read'],
    ['something that is not a list', () => new Response('{}', { status: 200 }), 'the answer is not a list'],
  ])('sends nothing when the list of issues is %s', async (_name, answer, message) => {
    const world = fakeGitlab({
      answer: (path, method) => (method === 'GET' && path.endsWith('/issues') ? answer() : undefined),
    });
    const error = await go('2027-01-01', world).then(
      () => '',
      (e: Error) => e.message,
    );
    expect(error).toContain(message);
    expect(error).not.toContain('glpat-synthetic');
    expect(world.writes).toEqual([]);
    expect(world.hooks).toEqual([]);
  });

  it.each([
    ['cannot be read', (method: string) => method === 'GET', 'it answered 500'],
    ['cannot be written', (method: string) => method === 'POST', 'it answered 403'],
  ])('sends nothing to the webhook when the notes %s', async (_name, when, message) => {
    let broken = false;
    const world = fakeGitlab({
      answer: (path, method) =>
        broken && path.endsWith('/notes') && when(method)
          ? new Response('{}', { status: method === 'GET' ? 500 : 403 })
          : undefined,
    });
    await go('2026-12-01', world);
    broken = true;
    await expect(go('2027-01-01', world)).rejects.toThrow(message);
    expect(world.issues[0]!.notes).toEqual([]);
    expect(world.hooks).toEqual([]);
  });

  it('sends nothing to the webhook when the notice was not written by the expected identity', async () => {
    const world = fakeGitlab();
    await go('2026-12-01', world);
    const other = fakeGitlab({ author: 5 });
    other.issues.push(...world.issues);
    await expect(go('2027-01-01', other)).rejects.toThrow('expected identity');
    expect(other.hooks).toEqual([]);
  });
});

describe('configuration of the notices', () => {
  const paths = (yaml: string): string[] => {
    const r = checkConfig(parse(yaml));
    return r.ok ? [] : r.issues.map((i) => i.path);
  };
  const one = (url: string) => `notifications: { site_url: "${url}", channels: [{ type: github-issue }] }`;
  it('refuses an address that could carry a key', () => {
    for (const url of [
      'http://a.example',
      'https://a.example/#u=x&k=y',
      'https://a.example/?k=y',
      'https://user:pass@a.example/',
    ])
      expect(paths(one(url)), url).toEqual(['notifications.site_url']);
    expect(paths(one('https://a.example/wrapped/'))).toEqual([]);
  });
  it('needs an issue channel, and each kind once', () => {
    expect(paths('notifications: { site_url: "https://a.example", channels: [{ type: webhook }] }')).toEqual([
      'notifications.channels',
    ]);
    expect(
      paths(
        'notifications: { site_url: "https://a.example", channels: [{ type: github-issue }, { type: github-issue }] }',
      ),
    ).toEqual(['notifications.channels']);
  });
  it('lets the administration save the switch and nothing about where it is sent', () => {
    expect(checkSettings('notify: { enabled: true, except_years: [2026] }').ok).toBe(true);
    expect(
      checkSettings('notifications: { site_url: "https://a.example", channels: [{ type: github-issue }] }').ok,
    ).toBe(false);
  });
  it('gives the page of a person the place of the issues only while they are on', () => {
    expect(noticeLinks(parseConfig(CHANNELS))).toEqual([]);
    expect(noticeLinks(parseConfig(CHANNELS + ON))).toEqual([
      {
        platform: 'github',
        name: 'team/notices',
        url: 'https://github.com/team/notices/issues?q=is%3Aissue+in%3Atitle+Wrapped',
      },
    ]);
  });
});
