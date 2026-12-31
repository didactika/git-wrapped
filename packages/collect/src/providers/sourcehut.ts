import { originOf, repoAllowed, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import { ApiClient } from '../shared/api-client';
import {
  MAX_REPOS,
  Sink,
  attempt,
  before,
  capRepos,
  langsFromFiles,
  limitNotice,
  parseUnifiedDiff,
} from '../shared/common';
import type { CollectContext, CollectResult, Step } from '../shared/common.types';
import { HttpError, type Fetch, waiting } from '../shared/http';
import type { RequestOptions } from '../shared/http.types';

export interface SourceHutOptions extends RequestOptions {
  host: string;
  token: string;
  insecure?: boolean;
  fetch?: Fetch;
}

interface ShRepo {
  rid: string;
  name: string;
  visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
}
interface ShSig {
  name: string;
  email: string;
  time: string;
}
interface ShCommit {
  id: string;
  author: ShSig;
  committer: ShSig;
  message: string;
  parents: { id: string }[];
  diff: string;
}

const REPOS_Q = `query($username:String!,$cursor:Cursor){ user(username:$username){ repositories(cursor:$cursor){ results{ rid name visibility } cursor } } }`;
const LOG_Q = `query($rid:ID!,$cursor:Cursor){ repository(rid:$rid){ log(cursor:$cursor){ results{ id author{ name email time } committer{ name email time } message parents{ id } diff } cursor } } }`;

/** Client of the git.sr.ht GraphQL API. */
export class SourceHut {
  readonly api: ApiClient;
  constructor(o: SourceHutOptions) {
    const origin = originOf(`git.${o.host}`, o.insecure);
    this.api = new ApiClient({
      base: origin,
      headers: { Authorization: `Bearer ${o.token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      fetch: o.fetch,
      ...waiting(o),
    });
  }
  async gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const r = await this.api.post<{ data?: T; errors?: { message: string }[] }>('/query', { query, variables });
    if (r.errors?.length) {
      const message = r.errors
        .map((e) => e.message)
        .join('; ')
        .slice(0, 300);
      // A repository without commits has no branch to walk.
      if (/reference not found|empty repository/i.test(message))
        throw new HttpError(
          /empty repository|reference not found/i.test(message) ? 409 : 404,
          `${this.api.base}/query`,
          message,
        );
      throw new Error(`SourceHut GraphQL: ${message}`);
    }
    return r.data as T;
  }
  async repos(username: string, onLimit?: () => void): Promise<ShRepo[]> {
    const out: ShRepo[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < 200; i++) {
      const d: { user: { repositories: { results: ShRepo[]; cursor: string | null } } | null } = await this.gql(
        REPOS_Q,
        { username: username.replace(/^~/, ''), cursor },
      );
      if (!d.user) throw new Error(`SourceHut: the user “${username}” does not exist or the token cannot see it.`);
      out.push(...d.user.repositories.results);
      cursor = d.user.repositories.cursor;
      if (!cursor) return out;
    }
    onLimit?.();
    return out;
  }
  async log(rid: string, since?: string, max = 4000, onLimit?: () => void): Promise<ShCommit[]> {
    const out: ShCommit[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < max; i++) {
      const d: { repository: { log: { results: ShCommit[]; cursor: string | null } } | null } = await this.gql(LOG_Q, {
        rid,
        cursor,
      });
      const page = d.repository?.log;
      if (!page) return out;
      out.push(...page.results);
      cursor = page.cursor;
      if (!cursor || !page.results.length || before(page.results[page.results.length - 1]?.committer.time, since))
        return out;
    }
    onLimit?.();
    return out;
  }
}

export async function collectSourceHut(src: SourceOf<'sourcehut'>, ctx: CollectContext): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token) throw new Error(`The variable ${src.token_env} with a SourceHut personal access token is missing.`);
  return collectSourceHutWith(
    new SourceHut({ host: src.host, token, fetch: ctx.fetch, ...waiting(ctx) }),
    src.host,
    src.users,
    src.repos,
    ctx,
  );
}

/**
 * SourceHut commits carry only name and e-mail, not a user. They are assigned with the aliases of `people` (e-mail or name) and,
 * without an alias, to a git account identified by the local part of the e-mail, which is not published.
 */
export async function collectSourceHutWith(
  sh: SourceHut,
  host: string,
  users: string[],
  filter: RepoFilter,
  ctx: CollectContext,
): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink('sourcehut', host, false);
  const mail = new Sink('git', undefined, false);
  for (const user of users) {
    const source = `SourceHut ${host}/${user}`;
    const top: Step = { source, step: 'repositories', warn: ctx.warn };
    const repos = capRepos(
      (await attempt(top, () => sh.repos(user, limitNotice(top, 'pages of repositories')))).filter(
        (r) => (ctx.visibility === 'all' || r.visibility === 'PUBLIC') && repoAllowed(filter, r.name, {}),
      ),
      ctx.maxRepos ?? MAX_REPOS,
      (r) => r.name,
      top,
    );
    say(`SourceHut ${host}/${user}: ${repos.length} repositories`);
    for (const repo of repos) {
      const at: Step = { source, repo: repo.name, step: 'commits', warn: ctx.warn };
      const commits = await attempt(
        at,
        () => sh.log(repo.rid, ctx.since, 4000, limitNotice(at, '4,000 pages of commits')),
        [] as ShCommit[],
        [404, 409],
      );
      let n = 0;
      for (const c of commits) {
        if (before(c.committer.time, ctx.since)) continue;
        const email = c.author.email.toLowerCase();
        const login = ctx.aliases?.get(email) ?? ctx.aliases?.get(c.author.name.toLowerCase());
        const files = parseUnifiedDiff(c.diff ?? '');
        const add = files.reduce((t, f) => t + f.additions, 0);
        if (login) sink.name(login, c.author.name);
        else mail.names.set(`email:${email}`, c.author.name);
        const ev = login ? sink.get(login) : mail.get(email);
        ev.commits.push({
          repo: repo.name,
          sha: c.id,
          date: new Date(c.committer.time).toISOString(),
          additions: add,
          deletions: files.reduce((t, f) => t + f.deletions, 0),
          files: files.length,
          message: c.message,
          langs: langsFromFiles(files),
          merge: c.parents.length > 1,
        });
        n++;
      }
      say(`  ${user}/${repo.name}: ${n} commits`);
    }
  }
  const res = sink.result();
  for (const [k, v] of mail.events) res.events.set(k, v);
  for (const [k, v] of mail.names) res.names.set(k, v);
  return res;
}
