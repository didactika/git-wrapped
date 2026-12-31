/**
 * `git-wrapped notify`: keeps one issue per year to subscribe to and posts on it, once, that the year is open. The posted comment
 * carries a marker and is the record of what was sent. When the identity, its role or that record cannot be verified, nothing is
 * sent. No message carries anything but the year and the address of the site.
 */
import {
  noticeIsDue,
  noticeText,
  yearsToWaitFor,
  type NotificationChannel,
  type WrappedConfig,
} from '@git-wrapped/core';
import { readEffective } from '../settings-store';

export interface NotifyOptions {
  dryRun?: boolean;
  env?: Record<string, string | undefined>;
  now?: Date;
  log?: (m: string) => void;
  fetch?: typeof fetch;
}

type IssueChannel = Extract<NotificationChannel, { type: 'github-issue' | 'gitlab-issue' }>;
const threadMark = (year: number) => `<!-- git-wrapped:thread:${year} -->`;
const sentMark = (year: number) => `<!-- git-wrapped:open:${year} -->`;
const PAGES = 20;

interface Thread {
  id: number;
  year: number;
}
/** What the notices need of a platform. Every read and write checks that it is our own identity speaking. */
interface Board {
  threads(): Promise<Thread[]>;
  create(year: number, title: string, body: string): Promise<void>;
  sent(t: Thread): Promise<boolean>;
  post(t: Thread, body: string): Promise<void>;
}

/** A request that never repeats what the other side answered, which could echo a credential. */
async function call(f: typeof fetch, url: string, init: RequestInit, what: string): Promise<unknown> {
  let res: Response;
  try {
    res = await f(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new Error(`${what}: it cannot be reached`);
  }
  if (!res.ok) throw new Error(`${what}: it answered ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new Error(`${what}: the answer cannot be read`);
  }
}

async function everyPage<T>(get: (page: number) => Promise<unknown>, what: string): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= PAGES; page++) {
    const list = await get(page);
    if (!Array.isArray(list)) throw new Error(`${what}: the answer is not a list`);
    all.push(...(list as T[]));
    if (list.length < 100) return all;
  }
  // A record that cannot be read whole could hide what was already sent.
  throw new Error(`${what}: there are too many to read them all`);
}

const threadsIn = (list: { id: number; text: string | null | undefined }[]): Thread[] =>
  list.flatMap(({ id, text }) => {
    const year = /<!-- git-wrapped:thread:(\d{4}) -->/.exec(text ?? '')?.[1];
    return year ? [{ id, year: Number(year) }] : [];
  });

interface GithubItem {
  number: number;
  body?: string | null;
  user?: { login?: string } | null;
  pull_request?: unknown;
}

/** Only with the token of a workflow or of a GitHub App installed on the repository: a token of a person is refused. */
async function github(repository: string, token: string, f: typeof fetch): Promise<Board> {
  const api = 'https://api.github.com';
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'git-wrapped',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
  const what = `GitHub ${repository}`;
  const get = (path: string) => call(f, `${api}${path}`, { headers }, what);
  const send = (path: string, method: string, body: unknown) =>
    call(f, `${api}${path}`, { method, headers, body: JSON.stringify(body) }, what);
  const reach = (await get('/installation/repositories?per_page=100')) as { repositories?: { full_name?: string }[] };
  if (!reach.repositories?.some((r) => r.full_name?.toLowerCase() === repository.toLowerCase()))
    throw new Error(`${what}: the token is not that of an App installed on this repository`);
  const viewer = (
    (await call(
      f,
      `${api}/graphql`,
      { method: 'POST', headers, body: JSON.stringify({ query: '{viewer{login}}' }) },
      what,
    )) as { data?: { viewer?: { login?: string } } }
  ).data?.viewer?.login;
  if (!viewer) throw new Error(`${what}: who the token is cannot be verified`);
  const me = `${viewer.replace(/\[bot\]$/, '')}[bot]`.toLowerCase();
  const mine = (i: GithubItem) => i.user?.login?.toLowerCase() === me;
  const issues = `/repos/${repository}/issues`;
  return {
    async threads() {
      const list = await everyPage<GithubItem>(
        (page) => get(`${issues}?creator=${encodeURIComponent(me)}&state=all&per_page=100&page=${page}`),
        what,
      );
      return threadsIn(list.filter((i) => mine(i) && !i.pull_request).map((i) => ({ id: i.number, text: i.body })));
    },
    async create(year, title, body) {
      const made = (await send(issues, 'POST', { title, body: `${body}\n\n${threadMark(year)}` })) as GithubItem;
      if (!mine(made)) throw new Error(`${what}: the issue of ${year} was not created by the expected identity`);
      // Subscribing still works on a locked conversation; nobody else can write to those who did.
      try {
        const res = await f(`${api}${issues}/${made.number}/lock`, {
          method: 'PUT',
          headers,
          redirect: 'manual',
          signal: AbortSignal.timeout(20_000),
        });
        if (!res.ok) throw new Error();
      } catch {
        throw new Error(`${what}: the issue of ${year} was created, but its conversation could not be locked`);
      }
    },
    async sent(t) {
      const list = await everyPage<GithubItem>(
        (page) => get(`${issues}/${t.id}/comments?per_page=100&page=${page}`),
        what,
      );
      return list.some((c) => mine(c) && c.body?.includes(sentMark(t.year)));
    },
    async post(t, body) {
      const made = (await send(`${issues}/${t.id}/comments`, 'POST', {
        body: `${body}\n\n${sentMark(t.year)}`,
      })) as GithubItem;
      if (!mine(made)) throw new Error(`${what}: the notice of ${t.year} was not written by the expected identity`);
    },
  };
}

interface GitlabItem {
  iid?: number;
  description?: string | null;
  body?: string | null;
  author?: { id?: number };
}

/** Only with a project or group access token whose role in the project can be read. */
async function gitlab(host: string, project: string, token: string, f: typeof fetch): Promise<Board> {
  const api = `https://${host}/api/v4`;
  const headers = { 'PRIVATE-TOKEN': token, 'Content-Type': 'application/json', 'User-Agent': 'git-wrapped' };
  const what = `GitLab ${host}/${project}`;
  const get = (path: string) => call(f, `${api}${path}`, { headers }, what);
  const send = (path: string, body: unknown) =>
    call(f, `${api}${path}`, { method: 'POST', headers, body: JSON.stringify(body) }, what);
  const user = (await get('/user')) as { id?: number; username?: string };
  if (!Number.isInteger(user.id) || !/^(project|group)_\d+_bot/.test(user.username ?? ''))
    throw new Error(`${what}: the token is not a project or group access token`);
  const at = `/projects/${encodeURIComponent(project)}`;
  const member = (await get(`${at}/members/all/${user.id}`)) as { access_level?: number };
  if (!(Number(member.access_level) >= 10)) throw new Error(`${what}: the role of the token cannot be verified`);
  const mine = (i: GitlabItem) => i.author?.id === user.id;
  return {
    async threads() {
      const list = await everyPage<GitlabItem>(
        (page) => get(`${at}/issues?author_id=${user.id}&state=all&per_page=100&page=${page}`),
        what,
      );
      return threadsIn(list.filter(mine).map((i) => ({ id: i.iid!, text: i.description })));
    },
    async create(year, title, body) {
      const made = (await send(`${at}/issues`, { title, description: `${body}\n\n${threadMark(year)}` })) as GitlabItem;
      if (!mine(made)) throw new Error(`${what}: the issue of ${year} was not created by the expected identity`);
    },
    async sent(t) {
      const list = await everyPage<GitlabItem>(
        (page) => get(`${at}/issues/${t.id}/notes?per_page=100&page=${page}`),
        what,
      );
      return list.some((c) => mine(c) && c.body?.includes(sentMark(t.year)));
    },
    async post(t, body) {
      const made = (await send(`${at}/issues/${t.id}/notes`, { body: `${body}\n\n${sentMark(t.year)}` })) as GitlabItem;
      if (!mine(made)) throw new Error(`${what}: the notice of ${t.year} was not written by the expected identity`);
    },
  };
}

const repositoryOf = (
  c: Extract<IssueChannel, { type: 'github-issue' }>,
  env: Record<string, string | undefined>,
): string | undefined => c.repository ?? env.GITHUB_REPOSITORY;
const nameOf = (c: IssueChannel, env: Record<string, string | undefined>): string =>
  c.type === 'github-issue'
    ? `GitHub ${repositoryOf(c, env) ?? '(the repository of the workflow)'}`
    : `GitLab ${c.host}/${c.project}`;

async function board(c: IssueChannel, env: Record<string, string | undefined>, f: typeof fetch): Promise<Board> {
  const token = env[c.token_env];
  if (!token) throw new Error(`${nameOf(c, env)}: the variable ${c.token_env} with its token is missing`);
  if (c.type === 'gitlab-issue') return gitlab(c.host, c.project, token, f);
  const repository = repositoryOf(c, env);
  if (!repository)
    throw new Error('github-issue: write “repository” in the channel, or run where GITHUB_REPOSITORY is set');
  return github(repository, token, f);
}

async function webhook(url: string | undefined, variable: string, text: string, f: typeof fetch): Promise<void> {
  if (!url?.startsWith('https://')) throw new Error(`webhook: the variable ${variable} does not hold an https address`);
  let status: number;
  try {
    status = (
      await f(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        redirect: 'manual',
        signal: AbortSignal.timeout(20_000),
      })
    ).status;
  } catch {
    throw new Error('webhook: it cannot be reached');
  }
  if (status < 200 || status > 299) throw new Error(`webhook: it answered ${status}`);
}

export async function notify(cfg: WrappedConfig, o: NotifyOptions = {}): Promise<void> {
  const env = o.env ?? process.env;
  const now = o.now ?? new Date();
  const log = o.log ?? console.log;
  const f = o.fetch ?? fetch;
  const n = cfg.notifications;
  if (!n || !cfg.notify?.enabled || cfg.demo) {
    log('notices are off: nothing is sent');
    return;
  }
  const issues = n.channels.filter((c): c is IssueChannel => c.type !== 'webhook');
  const hook = n.channels.find((c) => c.type === 'webhook');
  const waiting = yearsToWaitFor(cfg, now);
  if (o.dryRun) {
    const year = Number(now.toISOString().slice(0, 4));
    log('dry run: nobody is contacted');
    for (const c of issues)
      log(`${nameOf(c, env)}: an issue to subscribe to for ${waiting.join(', ') || 'no year'} (if it has none)`);
    const open = [year - 1, year].filter((y) => noticeIsDue(cfg, y, now));
    if (!open.length) log('no year opened in the last days: no notice is due');
    for (const y of open)
      log(
        `${y} is open. Posted once, only on an issue of ${y} made while it was closed${hook ? ', and then to the webhook' : ''}:\n${noticeText(cfg.languages, y, n.site_url).open}`,
      );
    return;
  }
  const failures: string[] = [];
  for (const [at, c] of issues.entries()) {
    try {
      const b = await board(c, env, f);
      const threads = await b.threads();
      for (const year of waiting) {
        if (threads.some((t) => t.year === year)) continue;
        const text = noticeText(cfg.languages, year, n.site_url);
        await b.create(year, text.title, text.body);
        log(`${nameOf(c, env)}: issue of ${year} created, to subscribe to`);
      }
      for (const t of threads) {
        // With two issues of one year, the notice on either counts.
        if (!noticeIsDue(cfg, t.year, now) || threads.find((x) => x.year === t.year) !== t) continue;
        let done = false;
        for (const same of threads.filter((x) => x.year === t.year)) done ||= await b.sent(same);
        if (done) continue;
        const { open } = noticeText(cfg.languages, t.year, n.site_url);
        await b.post(t, open);
        log(`${nameOf(c, env)}: notice of ${t.year} posted`);
        // Once, and only after the record of the first channel is written: a failure is reported, not tried again, and
        // holds back no other notice.
        if (hook && at === 0) {
          try {
            await webhook(env[hook.url_env], hook.url_env, open, f);
            log(`webhook: notice of ${t.year} sent`);
          } catch (e) {
            failures.push((e as Error).message);
          }
        }
      }
    } catch (e) {
      failures.push((e as Error).message);
    }
  }
  if (failures.length) throw new Error(`Not every notice could be sent:\n  - ${failures.join('\n  - ')}`);
}

export const notifyFromConfig = (cfgPath: string, o: NotifyOptions = {}): Promise<void> =>
  notify(readEffective(cfgPath).config, o);
