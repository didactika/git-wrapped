import { originOf, repoAllowed, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import { ApiClient, Sink, before, langsFromFiles, parseUnifiedDiff, type CollectContext, type CollectResult } from './common';
import type { Fetch } from './http';

export interface SourceHutOptions { host: string; token: string; insecure?: boolean; fetch?: Fetch; sleep?: (ms: number) => Promise<void> }

interface ShRepo { rid: string; name: string; visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE' }
interface ShSig { name: string; email: string; time: string }
interface ShCommit { id: string; author: ShSig; committer: ShSig; message: string; parents: { id: string }[]; diff: string }

const REPOS_Q = `query($username:String!,$cursor:Cursor){ user(username:$username){ repositories(cursor:$cursor){ results{ rid name visibility } cursor } } }`;
const LOG_Q = `query($rid:ID!,$cursor:Cursor){ repository(rid:$rid){ log(cursor:$cursor){ results{ id author{ name email time } committer{ name email time } message parents{ id } diff } cursor } } }`;

/** Cliente de la API GraphQL de git.sr.ht. */
export class SourceHut {
  readonly api: ApiClient;
  constructor(o: SourceHutOptions) {
    const origin = originOf(`git.${o.host}`, o.insecure);
    this.api = new ApiClient({ base: origin, headers: { Authorization: `Bearer ${o.token}`, 'Content-Type': 'application/json', Accept: 'application/json' }, fetch: o.fetch, sleep: o.sleep });
  }
  async gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const r = await this.api.post<{ data?: T; errors?: { message: string }[] }>('/query', { query, variables });
    if (r.errors?.length && !r.data) throw new Error(`SourceHut GraphQL: ${r.errors.map((e) => e.message).join('; ').slice(0, 300)}`);
    return r.data as T;
  }
  async repos(username: string): Promise<ShRepo[]> {
    const out: ShRepo[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < 50; i++) {
      const d: { user: { repositories: { results: ShRepo[]; cursor: string | null } } | null } = await this.gql(REPOS_Q, { username: username.replace(/^~/, ''), cursor });
      if (!d.user) throw new Error(`SourceHut: no existe el usuario «${username}» o el token no lo ve.`);
      out.push(...d.user.repositories.results);
      cursor = d.user.repositories.cursor;
      if (!cursor) break;
    }
    return out;
  }
  async log(rid: string, since?: string, max = 400): Promise<ShCommit[]> {
    const out: ShCommit[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < max; i++) {
      const d: { repository: { log: { results: ShCommit[]; cursor: string | null } } | null } = await this.gql(LOG_Q, { rid, cursor });
      const page = d.repository?.log;
      if (!page) break;
      out.push(...page.results);
      cursor = page.cursor;
      if (!cursor || !page.results.length || before(page.results[page.results.length - 1]?.committer.time, since)) break;
    }
    return out;
  }
}

export async function collectSourceHut(src: SourceOf<'sourcehut'>, ctx: CollectContext): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token) throw new Error(`Falta la variable ${src.token_env} con un token de acceso personal de SourceHut.`);
  return collectSourceHutWith(new SourceHut({ host: src.host, token, fetch: ctx.fetch, sleep: ctx.sleep }), src.host, src.users, src.repos, ctx);
}

/**
 * Los commits de SourceHut solo llevan nombre y correo, no un usuario. Se atribuyen con los alias de `people` (correo o nombre) y,
 * si no hay alias, a una cuenta de git identificada por la parte local del correo, que no se publica.
 */
export async function collectSourceHutWith(sh: SourceHut, host: string, users: string[], filter: RepoFilter, ctx: CollectContext): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink('sourcehut', host, false);
  const mail = new Sink('git', undefined, false);
  for (const user of users) {
    const repos = (await sh.repos(user))
      .filter((r) => (ctx.visibility === 'all' || r.visibility === 'PUBLIC') && repoAllowed(filter, r.name, {}))
      .slice(0, ctx.maxRepos ?? 1000);
    say(`SourceHut ${host}/${user}: ${repos.length} repositorios`);
    for (const repo of repos) {
      const commits = await sh.log(repo.rid, ctx.since);
      let n = 0;
      for (const c of commits) {
        if (before(c.committer.time, ctx.since)) continue;
        const email = c.author.email.toLowerCase();
        const login = ctx.aliases?.get(email) ?? ctx.aliases?.get(c.author.name.toLowerCase());
        const files = parseUnifiedDiff(c.diff ?? '');
        const add = files.reduce((t, f) => t + f.additions, 0);
        if (login) sink.name(login, c.author.name); else mail.names.set(`email:${email}`, c.author.name);
        const ev = login ? sink.get(login) : mail.get(email);
        ev.commits.push({
          repo: repo.name, sha: c.id, date: new Date(c.committer.time).toISOString(), additions: add, deletions: files.reduce((t, f) => t + f.deletions, 0), files: files.length,
          message: c.message, langs: langsFromFiles(files), merge: c.parents.length > 1,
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
