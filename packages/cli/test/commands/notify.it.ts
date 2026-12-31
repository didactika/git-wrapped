/**
 * The notices from end to end: the built command line (`npm run build`), run as a workflow runs it, against local receivers that
 * stand for GitHub, GitLab and the webhook. All people, addresses and tokens are made up.
 *
 *   npx vitest run --config vitest.integration.config.ts notify.it
 */
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const CLI = fileURLToPath(new URL('../../dist/cli.js', import.meta.url));
const PRELOAD = new URL('./notify-receivers.mjs', import.meta.url).href;

const SITE = 'https://wrapped.example.org/';
const HOOK_PATH = '/T000/B000/made-up-secret-part';
const SECRETS = {
  GITHUB_TOKEN: 'ghs_madeUpForTheTest0000000000000000000',
  GITLAB_NOTIFY_TOKEN: 'glpat-madeUpForTheTest00',
  WRAPPED_WEBHOOK_URL: `https://hooks.example.org${HOOK_PATH}`,
};
const BOT = 'github-actions[bot]';
const BOT_ID = 77;
const GL = '/api/v4/projects/team%2Fnotices';

type Receiver = 'github' | 'gitlab' | 'webhook';
type Failure = 500 | 429 | 'silent';

interface Request {
  to: Receiver;
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: Record<string, string> | null;
}
interface Thread {
  title: string;
  body: string;
  locked: boolean;
  comments: string[];
}

let server: Server;
let base: string;
let dir: string;
let requests: Request[];
let github: Thread[];
let gitlab: Thread[];
let hooks: string[];
let failing: Partial<Record<Receiver, Failure>>;
/** Everything the command line printed in a test. */
let printed: string;

const githubIssue = (t: Thread, i: number) => ({ number: i + 1, body: t.body, user: { login: BOT } });
const gitlabIssue = (t: Thread, i: number) => ({ iid: i + 1, description: t.body, author: { id: BOT_ID } });

/** What a platform or the webhook answers: the parts of their APIs the product calls, and nothing else (404). */
function answer({ to, method, path, body }: Request): [number, unknown] {
  if (to === 'webhook') {
    if (method !== 'POST' || path !== HOOK_PATH) return [404, {}];
    hooks.push(body!.text!);
    return [200, 'ok'];
  }
  if (to === 'github') {
    if (path === '/installation/repositories') return [200, { repositories: [{ full_name: 'team/notices' }] }];
    if (path === '/graphql') return [200, { data: { viewer: { login: BOT } } }];
    const issues = '/repos/team/notices/issues';
    if (path === issues && method === 'GET') return [200, github.map(githubIssue)];
    if (path === issues && method === 'POST') {
      github.push({ title: body!.title!, body: body!.body!, locked: false, comments: [] });
      return [201, githubIssue(github.at(-1)!, github.length - 1)];
    }
    const [, n, what] = /^\/repos\/team\/notices\/issues\/(\d+)\/(lock|comments)$/.exec(path) ?? [];
    const thread = github[Number(n) - 1];
    if (!thread) return [404, {}];
    if (what === 'lock') {
      thread.locked = true;
      return [204, null];
    }
    if (method === 'GET') return [200, thread.comments.map((c) => ({ body: c, user: { login: BOT } }))];
    thread.comments.push(body!.body!);
    return [201, { body: body!.body, user: { login: BOT } }];
  }
  if (path === '/api/v4/user') return [200, { id: BOT_ID, username: 'project_12_bot_0a1b' }];
  if (path === `${GL}/members/all/${BOT_ID}`) return [200, { access_level: 10 }];
  if (path === `${GL}/issues` && method === 'GET') return [200, gitlab.map(gitlabIssue)];
  if (path === `${GL}/issues` && method === 'POST') {
    gitlab.push({ title: body!.title!, body: body!.description!, locked: false, comments: [] });
    return [201, gitlabIssue(gitlab.at(-1)!, gitlab.length - 1)];
  }
  const thread = gitlab[Number(/\/issues\/(\d+)\/notes$/.exec(path)?.[1]) - 1];
  if (!thread) return [404, {}];
  if (method === 'GET') return [200, thread.comments.map((c) => ({ body: c, author: { id: BOT_ID } }))];
  thread.comments.push(body!.body!);
  return [201, { body: body!.body, author: { id: BOT_ID } }];
}

const RECEIVERS: Record<string, Receiver> = {
  'api.github.com': 'github',
  'gitlab.example.com': 'gitlab',
  'hooks.example.org': 'webhook',
};

beforeAll(async () => {
  server = createServer((req, res) => {
    let text = '';
    req.on('data', (c) => (text += c));
    req.on('end', () => {
      const [, host, rest] = /^\/([^/]+)([^?]*)/.exec(req.url!)!;
      const request: Request = {
        to: RECEIVERS[host!]!,
        method: req.method!,
        path: rest!,
        headers: req.headers,
        body: text ? (JSON.parse(text) as Record<string, string>) : null,
      };
      requests.push(request);
      const failure = failing[request.to];
      if (failure === 'silent') return;
      // A failing receiver echoes what it was sent, as a careless proxy would: none of it may be printed.
      const [status, value] = failure
        ? [failure, { message: `${req.headers.authorization} ${req.headers['private-token']} ${SITE}${rest}` }]
        : answer(request);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(value === null ? undefined : JSON.stringify(value));
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'wrapped-notify-'));
  [requests, github, gitlab, hooks, failing, printed] = [[], [], [], [], {}, ''];
});

/** No run of any test prints a token or the address of the webhook. */
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  for (const secret of [...Object.values(SECRETS), HOOK_PATH]) expect(printed).not.toContain(secret);
});

interface Instance {
  channels?: ('github' | 'gitlab' | 'webhook')[];
  years?: string;
  languages?: string;
  notify?: string;
  more?: string;
}

const CHANNEL = {
  github: '    - { type: github-issue }\n',
  gitlab: '    - { type: gitlab-issue, host: gitlab.example.com, project: team/notices }\n',
  webhook: '    - { type: webhook }\n',
};

function config(o: Instance = {}): string {
  const file = join(dir, 'wrapped.yml');
  writeFileSync(
    file,
    `years: ${o.years ?? '{ open: [], automatic_from: 2026 }'}
languages: ${o.languages ?? '[es, en]'}
notify: ${o.notify ?? '{ enabled: true }'}
notifications:
  site_url: ${SITE}
  channels:
${(o.channels ?? ['github', 'webhook']).map((c) => CHANNEL[c]).join('')}${o.more ?? ''}`,
  );
  return file;
}

/** The command line with an environment of its own: nothing of the machine that runs the test reaches it. */
function cli(args: string[], now?: string): Promise<{ code: number; out: string; err: string }> {
  return new Promise((done) => {
    execFile(
      process.execPath,
      ['--import', PRELOAD, CLI, ...args],
      {
        cwd: dir,
        env: { ...SECRETS, GITHUB_REPOSITORY: 'team/notices', GW_IT_RECEIVERS: base, GW_IT_NOW: now ?? '' },
        timeout: 90_000,
      },
      (error, out, err) => {
        printed += out + err;
        done({ code: error ? Number(error.code ?? -1) : 0, out, err });
      },
    );
  });
}

const notify = (file: string, day: string, ...more: string[]) =>
  cli(['notify', '--config', file, ...more], `${day}T09:00:00Z`);

async function ok(file: string, day: string): Promise<string> {
  const run = await notify(file, day);
  expect(run.err).toBe('');
  expect(run.code).toBe(0);
  return run.out;
}

const writes = () => requests.filter((r) => r.method !== 'GET' && r.path !== '/graphql');
const notices = (threads: Thread[]) => threads.map((t) => t.comments.length);

const EN = `Your Wrapped 2026 is open: ${SITE}`;
const ES = `Ya puedes ver tu Wrapped 2026: ${SITE}`;

describe('what each channel receives', () => {
  it('GitHub and the webhook: one issue to subscribe to, then one comment and one message, however often it runs', async () => {
    const file = config();
    await ok(file, '2026-12-01');
    expect(writes().map((r) => `${r.to} ${r.method} ${r.path}`)).toEqual([
      'github POST /repos/team/notices/issues',
      'github PUT /repos/team/notices/issues/1/lock',
    ]);
    expect(writes()[0]!.body).toEqual({
      title: 'Wrapped 2026: avísame',
      body:
        'Para que te avisen cuando se abra el Wrapped 2026, suscríbete a esta incidencia. Para dejar de recibir avisos, cancela la suscripción.\n\n' +
        'To be told when the Wrapped 2026 opens, subscribe to this issue. To stop, unsubscribe.\n\n' +
        '<!-- git-wrapped:thread:2026 -->',
    });
    for (const day of ['2026-12-02', '2026-12-31']) await ok(file, day);
    expect(writes()).toHaveLength(2);

    requests = [];
    await ok(file, '2027-01-01');
    const sent = writes().filter((r) => !r.path.endsWith('/lock') && !r.path.endsWith('/issues'));
    expect(sent.map((r) => [r.to, r.method, r.path, r.body])).toEqual([
      [
        'github',
        'POST',
        '/repos/team/notices/issues/1/comments',
        { body: `${ES}\n${EN}\n\n<!-- git-wrapped:open:2026 -->` },
      ],
      ['webhook', 'POST', HOOK_PATH, { text: `${ES}\n${EN}` }],
    ]);
    for (const r of requests.filter((x) => x.to === 'github')) {
      expect(r.headers.authorization).toBe(`Bearer ${SECRETS.GITHUB_TOKEN}`);
      expect(r.headers['user-agent']).toBe('git-wrapped');
      expect(r.headers['x-github-api-version']).toBe('2022-11-28');
    }
    const hook = requests.find((r) => r.to === 'webhook')!;
    expect(hook.headers['content-type']).toBe('application/json');
    expect(hook.headers.authorization).toBeUndefined();

    for (const day of ['2027-01-01', '2027-01-02', '2027-01-08', '2027-02-01']) await ok(file, day);
    expect(hooks).toHaveLength(1);
    // 2027 has its own issue by then, with nothing on it.
    expect(notices(github)).toEqual([1, 0]);
  });

  it('GitLab: the same, with a project access token in its own header', async () => {
    const file = config({ channels: ['gitlab', 'webhook'] });
    for (const day of ['2026-12-01', '2027-01-01', '2027-01-02']) await ok(file, day);
    expect(gitlab.map((t) => t.title)).toEqual(['Wrapped 2026: avísame', 'Wrapped 2027: avísame']);
    expect(gitlab[0]!.body).toContain('<!-- git-wrapped:thread:2026 -->');
    expect(gitlab.map((t) => t.comments)).toEqual([[`${ES}\n${EN}\n\n<!-- git-wrapped:open:2026 -->`], []]);
    expect(hooks).toEqual([`${ES}\n${EN}`]);
    for (const r of requests.filter((x) => x.to === 'gitlab')) {
      expect(r.headers['private-token']).toBe(SECRETS.GITLAB_NOTIFY_TOKEN);
      expect(r.headers.authorization).toBeUndefined();
    }
  });

  /**
   * Who is told is decided by who subscribed on the platform. The product must therefore never pick people itself: whoever
   * subscribed, unsubscribed or did nothing is left as they are.
   */
  it('writes to the thread only: it subscribes nobody, mentions nobody and writes to no person', async () => {
    const file = config({ channels: ['github', 'gitlab', 'webhook'] });
    for (const day of ['2026-12-01', '2027-01-01']) await ok(file, day);
    for (const r of writes().filter((x) => x.to !== 'webhook')) {
      expect(r.path).toMatch(/\/(issues|issues\/\d+\/(lock|comments|notes))$/);
      expect(Object.keys(r.body ?? {}).filter((k) => !['title', 'body', 'description'].includes(k))).toEqual([]);
      expect(Object.values(r.body ?? {}).join('\n')).not.toMatch(/(^|[^\w])@\w/);
    }
    expect(requests.filter((r) => /subscri|notification|watch|members(?!\/all\/77)|\/users/.test(r.path))).toEqual([]);
  });

  it.each([
    ['[es]', 'Wrapped 2026: avísame', ES],
    ['[en]', 'Wrapped 2026: notify me', EN],
    ['[en, es]', 'Wrapped 2026: notify me', `${EN}\n${ES}`],
    ['[fr]', 'Wrapped 2026: notify me', EN],
  ])('speaks the languages of the instance %s', async (languages, title, text) => {
    const file = config({ languages });
    for (const day of ['2026-12-01', '2027-01-01']) await ok(file, day);
    expect(github[0]!.title).toBe(title);
    expect(hooks).toEqual([text]);
  });
});

describe('which years are announced', () => {
  it.each([
    ['left out of the notices', { notify: '{ enabled: true, except_years: [2026] }' }],
    ['closed', { years: '{ open: [], automatic_from: 2026, closed: [2026] }' }],
  ])('nothing for a year %s, with its issue already made or not', async (_name, hidden) => {
    await ok(config(), '2026-12-01');
    for (const day of ['2027-01-01', '2027-01-02']) await ok(config(hidden), day);
    expect(notices(github)).toEqual([0, 0]);
    expect(hooks).toEqual([]);

    github = [];
    await ok(config(hidden), '2026-12-01');
    expect(github).toEqual([]);
  });

  it('opening every year at once does not send a message for each old one', async () => {
    const manual = '{ open: [] }';
    for (const day of ['2024-06-01', '2025-06-01', '2026-06-01', '2027-06-01'])
      await ok(config({ years: manual }), day);
    expect(github.map((t) => t.title.slice(0, 12))).toEqual([2024, 2025, 2026, 2027].map((y) => `Wrapped ${y}`));
    for (const day of ['2027-06-02', '2027-06-03']) await ok(config({ years: '{ open: all }' }), day);
    // Only the year whose day has not long passed.
    expect(notices(github)).toEqual([0, 0, 0, 1]);
    expect(hooks).toEqual([expect.stringContaining('Wrapped 2027')]);
  });

  it('nothing with the notices switched off from the administration', async () => {
    writeFileSync(join(dir, 'settings.yml'), 'notify: { enabled: false }\n');
    const file = config({ more: 'settings: { dir: . }\n' });
    for (const day of ['2026-12-01', '2027-01-01']) expect(await ok(file, day)).toContain('nothing is sent');
    expect(requests).toEqual([]);
  });

  it('a dry run sends nothing, on a day with a notice due', async () => {
    const file = config({ channels: ['github', 'gitlab', 'webhook'] });
    await ok(file, '2026-12-01');
    requests = [];
    const run = await notify(file, '2027-01-01', '--dry-run');
    expect(run).toMatchObject({ code: 0, err: '' });
    expect(run.out).toContain('dry run: nobody is contacted');
    expect(run.out).toContain(EN);
    expect(requests).toEqual([]);
  });
});

describe('a receiver that fails', () => {
  const all: Instance = { channels: ['github', 'gitlab', 'webhook'] };

  it.each<Failure>([500, 429, 'silent'])('GitHub (%s) does not stop GitLab and is reported', async (failure) => {
    const file = config(all);
    await ok(file, '2026-12-01');
    failing = { github: failure };
    const run = await notify(file, '2027-01-01');
    expect(run.code).toBe(1);
    expect(run.err).toContain(
      failure === 'silent'
        ? 'GitHub team/notices: it cannot be reached'
        : `GitHub team/notices: it answered ${failure}`,
    );
    expect(notices(gitlab)).toEqual([1, 0]);
    // The webhook goes with the first channel: it waits until that one works, and nothing is sent twice.
    expect(hooks).toEqual([]);
    failing = {};
    await ok(file, '2027-01-02');
    await ok(file, '2027-01-03');
    expect([notices(github), notices(gitlab), hooks.length]).toEqual([[1, 0], [1, 0], 1]);
  });

  it.each<Failure>([500, 429])('GitLab (%s) does not stop GitHub or the webhook', async (failure) => {
    const file = config(all);
    await ok(file, '2026-12-01');
    failing = { gitlab: failure };
    const run = await notify(file, '2027-01-01');
    expect(run.code).toBe(1);
    expect(run.err).toContain(`GitLab gitlab.example.com/team/notices: it answered ${failure}`);
    expect([notices(github), hooks.length]).toEqual([[1, 0], 1]);
  });

  it.each<Failure>([500, 429, 'silent'])(
    'the webhook (%s) stops no other notice, is reported and is not tried again',
    async (failure) => {
      // Two years due at once: the one that ended and, opened early by hand, the new one.
      const closed = '{ open: [] }';
      const channels: Instance['channels'] = ['github', 'gitlab', 'webhook'];
      await ok(config({ channels, years: closed }), '2026-12-01');
      github.push({ ...github[0]!, body: '<!-- git-wrapped:thread:2027 -->', comments: [] });
      gitlab.push({ ...gitlab[0]!, body: '<!-- git-wrapped:thread:2027 -->', comments: [] });
      const open = config({ channels, years: '{ open: all }' });
      requests = [];
      failing = { webhook: failure };
      const run = await notify(open, '2027-01-02');
      expect(run.code).toBe(1);
      expect(run.err).toContain(
        failure === 'silent' ? 'webhook: it cannot be reached' : `webhook: it answered ${failure}`,
      );
      expect([notices(github), notices(gitlab)]).toEqual([
        [1, 1],
        [1, 1],
      ]);
      expect(requests.filter((r) => r.to === 'webhook')).toHaveLength(2);
      failing = {};
      await ok(open, '2027-01-03');
      expect(hooks).toEqual([]);
    },
  );
});

describe('reminders', () => {
  const DAY = 86_400_000;
  const file = (publishOn: string, more = '') => {
    const path = join(dir, 'wrapped.yml');
    writeFileSync(path, `publish_on: '${publishOn}'\n${more}`);
    return path;
  };
  const lines = (left: number, due: string, publishOn: string) =>
    `left=${left}\ndue=${due}\nnone=${due ? 'false' : 'true'}\npublish_on=${publishOn}\n`;

  it.each([
    ['in the middle of a year', '12-15', '2026-12-15'],
    ['across the change of year', '01-10', '2027-01-10'],
    ['across a 29th of February', '03-01', '2028-03-01'],
  ])('are due 30, 14, 7, 3, 2 and 1 days before and on no other day, %s', async (_name, publishOn, day) => {
    const path = file(publishOn);
    const due: [number, string][] = [];
    for (let left = 40; left >= 0; left--) {
      const today = new Date(Date.parse(day) - left * DAY).toISOString().slice(0, 10);
      const run = await cli(['reminders', '--config', path, '--today', today]);
      const found = /^due=(.+)$/m.exec(run.out)?.[1] ?? '';
      expect(run.out, today).toBe(lines(left, found, publishOn));
      if (found) due.push([left, found]);
    }
    expect(due).toEqual([30, 14, 7, 3, 2, 1].map((n) => [n, `${n}d`]));
    expect(requests).toEqual([]);
  });

  it('start over the day after, towards the following year', async () => {
    const run = await cli(['reminders', '--config', file('12-31'), '--today', '2027-01-01']);
    expect(run.out).toBe(lines(364, '', '12-31'));
  });

  it.each([
    ['UTC', 2, '2d'],
    ['Europe/Madrid', 1, '1d'],
    ['America/Mexico_City', 2, '2d'],
  ])('count from the day it is in the zone of the instance (%s)', async (timezone, left, due) => {
    const path = file('12-15', `timezone: ${timezone}\n`);
    // 00:30 of the 14th in Madrid, 17:30 of the 13th in Mexico City.
    const run = await cli(['reminders', '--config', path], '2026-12-13T23:30:00Z');
    expect(run.out).toBe(lines(left, due, '12-15'));
  });
});
