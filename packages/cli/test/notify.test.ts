import { describe, expect, it } from 'vitest';
import { checkConfig, checkSettings, noticeLinks, parseConfig, yearsToWaitFor } from '@git-wrapped/core';
import { parse } from 'yaml';
import { notify } from '../src/notify';

const BASE = 'years: { open: [], automatic_from: 2026 }\nlanguages: [es, en]\n';
const CHANNELS = 'notifications:\n  site_url: https://wrapped.example.org/\n  channels:\n    - type: github-issue\n      repository: team/notices\n    - type: webhook\n';
const ON = 'notify: { enabled: true }\n';
const env = { GITHUB_TOKEN: 'ghs_synthetic', WRAPPED_WEBHOOK_URL: 'https://hooks.example.org/T000/secret-part' };
const BOT = 'github-actions[bot]';

interface Issue { number: number; body: string; user: { login: string }; comments: { body: string; user: { login: string } }[] }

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
    if (url.host === 'hooks.example.org') { hooks.push(body.text!); return json({}); }
    if (url.pathname === '/installation/repositories') return json({ repositories: [{ full_name: o.installed ?? 'team/notices' }] });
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

async function run(yaml: string, day: string, world = fake(), extra: { dryRun?: boolean; env?: Record<string, string> } = {}) {
  const lines: string[] = [];
  await notify(parseConfig(yaml), { fetch: world.f, env: extra.env ?? env, dryRun: extra.dryRun, now: new Date(`${day}T12:00:00Z`), log: (m) => lines.push(m) });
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
    expect(world.hooks).toEqual(['Ya puedes ver tu Wrapped 2026: https://wrapped.example.org/\nYour Wrapped 2026 is open: https://wrapped.example.org/']);
    const late = fake();
    await run(yaml, '2027-06-01', late);
    expect(late.issues.map((i) => i.body)).toEqual([expect.stringContaining('thread:2027')]);
    expect(late.hooks).toEqual([]);
  });

  it('leaves a year out', async () => {
    const world = fake();
    await run(BASE + CHANNELS + ON, '2026-12-01', world);
    await run(`${BASE}${CHANNELS}notify: { enabled: true, except_years: [2026] }\n`, '2027-01-02', world);
    expect(world.issues[0]!.comments).toEqual([]);
    expect(world.hooks).toEqual([]);
    expect(yearsToWaitFor(parseConfig(`${BASE}notify: { enabled: true, except_years: [2026] }`), new Date('2026-12-01T00:00:00Z'))).toEqual([]);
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
    const error = await run(BASE + CHANNELS + ON, '2027-01-02', { ...world, f: failing }).catch((e: Error) => e.message);
    expect(error).toContain('webhook: it cannot be reached');
    expect(error).not.toMatch(/secret-part|ghs_synthetic/);
  });
});

describe('configuration of the notices', () => {
  const paths = (yaml: string): string[] => { const r = checkConfig(parse(yaml)); return r.ok ? [] : r.issues.map((i) => i.path); };
  const one = (url: string) => `notifications: { site_url: "${url}", channels: [{ type: github-issue }] }`;
  it('refuses an address that could carry a key', () => {
    for (const url of ['http://a.example', 'https://a.example/#u=x&k=y', 'https://a.example/?k=y', 'https://user:pass@a.example/']) expect(paths(one(url)), url).toEqual(['notifications.site_url']);
    expect(paths(one('https://a.example/wrapped/'))).toEqual([]);
  });
  it('needs an issue channel, and each kind once', () => {
    expect(paths('notifications: { site_url: "https://a.example", channels: [{ type: webhook }] }')).toEqual(['notifications.channels']);
    expect(paths('notifications: { site_url: "https://a.example", channels: [{ type: github-issue }, { type: github-issue }] }')).toEqual(['notifications.channels']);
  });
  it('lets the administration save the switch and nothing about where it is sent', () => {
    expect(checkSettings('notify: { enabled: true, except_years: [2026] }').ok).toBe(true);
    expect(checkSettings('notifications: { site_url: "https://a.example", channels: [{ type: github-issue }] }').ok).toBe(false);
  });
  it('gives the page of a person the place of the issues only while they are on', () => {
    expect(noticeLinks(parseConfig(CHANNELS))).toEqual([]);
    expect(noticeLinks(parseConfig(CHANNELS + ON))).toEqual([{ platform: 'github', name: 'team/notices', url: 'https://github.com/team/notices/issues?q=is%3Aissue+in%3Atitle+Wrapped' }]);
  });
});
