import { originOf, repoAllowed, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import { ApiClient, Sink, before, langsFromPaths, nextLink, optional, type CollectContext, type CollectResult } from './common';
import type { Fetch } from './http';

export interface GiteaOptions { host: string; token: string; insecure?: boolean; fetch?: Fetch; sleep?: (ms: number) => Promise<void> }

export interface GiteaRepo { name: string; full_name: string; owner: { login: string }; private: boolean; archived: boolean; fork: boolean; empty?: boolean; has_issues?: boolean; has_pull_requests?: boolean; clone_url?: string }
interface GtUser { login: string; full_name?: string }
interface GtCommit {
  sha: string; created?: string;
  commit: { message: string; author: { name: string; email: string; date: string }; committer?: { date: string } };
  author: GtUser | null; parents?: { sha: string }[]; stats?: { additions: number; deletions: number; total: number }; files?: { filename: string }[];
}
interface GtPull {
  number: number; state: 'open' | 'closed'; merged: boolean; merged_at: string | null; closed_at: string | null; created_at: string; user: GtUser | null;
  additions?: number; deletions?: number; requested_reviewers?: GtUser[] | null;
}
interface GtReview { user: GtUser | null; state: string; submitted_at: string; dismissed?: boolean }
interface GtIssue { number: number; created_at: string; closed_at: string | null; user: GtUser | null; pull_request?: unknown }

/** Cliente de la API v1 de Gitea (la misma que ofrecen Forgejo, Codeberg y, en parte, Gogs). */
export class Gitea {
  readonly api: ApiClient;
  constructor(o: GiteaOptions) {
    this.api = new ApiClient({ base: `${originOf(o.host, o.insecure)}/api/v1`, headers: { Authorization: `token ${o.token}`, Accept: 'application/json' }, fetch: o.fetch, sleep: o.sleep });
  }
  /** Todas las páginas de una lista. Se avanza con la cabecera `Link`; sin ella, mientras la página venga llena. */
  async pages<T>(path: string, max = 50, size = 50, done?: (page: T[]) => boolean): Promise<T[]> {
    const out: T[] = [];
    const sep = path.includes('?') ? '&' : '?';
    let next: string | null = `${path}${sep}limit=${size}&page=1`;
    for (let i = 1; i <= max && next; i++) {
      const res = await this.api.fetch(next);
      const items = (await res.json()) as T[];
      if (!Array.isArray(items)) throw new Error('Respuesta inesperada de la API de Gitea: se esperaba una lista.');
      out.push(...items);
      const link = nextLink(res);
      next = link ?? (!res.headers.has('link') && items.length >= size ? `${path}${sep}limit=${size}&page=${i + 1}` : null);
      if (!items.length || done?.(items)) next = null;
    }
    return out;
  }
  /** Repositorios de una organización o, si no existe, de un usuario. */
  async ownerRepos(owner: string): Promise<GiteaRepo[]> {
    const o = encodeURIComponent(owner);
    try { return await this.pages<GiteaRepo>(`/orgs/${o}/repos`); } catch (e) {
      if ((e as { status?: number }).status === 404) return this.pages<GiteaRepo>(`/users/${o}/repos`);
      throw e;
    }
  }
  async me(): Promise<GtUser> { return this.api.json<GtUser>('/user'); }
}

const iss = (e: unknown): number | undefined => (e as { status?: number })?.status;

/** Recolecta organizaciones o usuarios de Gitea, Forgejo y Codeberg. */
export async function collectGitea(src: SourceOf<'gitea' | 'forgejo' | 'codeberg'>, ctx: CollectContext): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token) throw new Error(`Falta la variable ${src.token_env} con un token de lectura de ${src.type === 'codeberg' ? 'Codeberg' : src.type === 'forgejo' ? 'Forgejo' : 'Gitea'} (${src.host}).`);
  const gt = new Gitea({ host: src.host, token, insecure: src.insecure, fetch: ctx.fetch, sleep: ctx.sleep });
  return collectGiteaWith(gt, src.host, src.owners, src.repos, src.type, ctx);
}

export async function collectGiteaWith(gt: Gitea, host: string, owners: string[], filter: RepoFilter, type: string, ctx: CollectContext): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink(type, host, true);
  for (const owner of owners) {
    const all = await gt.ownerRepos(owner);
    const repos = all
      .filter((r) => (ctx.visibility === 'all' || !r.private) && !r.empty && repoAllowed(filter, r.name, { archived: r.archived, fork: r.fork }))
      .slice(0, ctx.maxRepos ?? 1000);
    say(`${host}/${owner}: ${repos.length} repositorios`);
    for (const repo of repos) await collectRepo(gt, repo, sink, ctx, say);
  }
  return sink.result();
}

async function collectRepo(gt: Gitea, repo: GiteaRepo, sink: Sink, ctx: CollectContext, say: (m: string) => void): Promise<void> {
  const base = `/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}`;
  const since = ctx.since ? `&since=${encodeURIComponent(ctx.since)}` : '';
  let commits: GtCommit[] = [];
  try { commits = await gt.pages<GtCommit>(`${base}/commits?stat=true&verification=false&files=true${since}`, 200, 50, (pg) => before(pg[pg.length - 1]?.commit.committer?.date ?? pg[pg.length - 1]?.commit.author.date, ctx.since)); } catch (e) {
    // Un repositorio sin permiso de lectura o sin código (409: vacío) no detiene al resto.
    if (![403, 404, 409].includes(iss(e) ?? 0)) throw e;
  }
  let n = 0;
  for (const c of commits) {
    const date = c.commit.committer?.date ?? c.commit.author.date;
    if (before(date, ctx.since)) continue;
    const login = c.author?.login;
    if (!login) { sink.miss(`${c.commit.author.name} <${c.commit.author.email}>`); continue; }
    sink.name(login, c.author?.full_name);
    const add = c.stats?.additions ?? 0;
    const paths = (c.files ?? []).map((f) => f.filename);
    sink.get(login).commits.push({
      repo: repo.name, sha: c.sha, date, additions: add, deletions: c.stats?.deletions ?? 0, files: paths.length, message: c.commit.message,
      langs: langsFromPaths(paths, add), merge: (c.parents?.length ?? 0) > 1,
    });
    n++;
  }
  const pulls = repo.has_pull_requests === false ? [] : await optional(gt.pages<GtPull>(`${base}/pulls?state=all`, 40), [] as GtPull[]);
  let np = 0;
  for (const p of pulls) {
    if (before(p.created_at, ctx.since) || !p.user) continue;
    const author = p.user.login;
    sink.name(author, p.user.full_name);
    const reviews = (await optional(gt.pages<GtReview>(`${base}/pulls/${p.number}/reviews`, 5), [] as GtReview[]))
      .filter((r) => r.user && r.user.login !== author && r.state !== 'PENDING' && !r.dismissed && r.submitted_at);
    const first = reviews.map((r) => r.submitted_at).sort()[0] ?? null;
    const reviewers = [...new Set(reviews.map((r) => (r.user as GtUser).login))];
    sink.get(author).pulls.push({
      repo: repo.name, number: p.number, createdAt: p.created_at, mergedAt: p.merged_at, closedAt: p.closed_at,
      state: p.merged ? 'merged' : p.state === 'open' ? 'open' : 'closed', additions: p.additions ?? 0, deletions: p.deletions ?? 0, reviewers, firstReviewAt: first,
    });
    for (const r of reviews) { sink.name((r.user as GtUser).login, r.user?.full_name); sink.get((r.user as GtUser).login).reviews.push({ repo: repo.name, pr: p.number, date: r.submitted_at, state: r.state, author }); }
    np++;
  }
  const issues = repo.has_issues === false ? [] : await optional(gt.pages<GtIssue>(`${base}/issues?type=issues&state=all${since}`, 40), [] as GtIssue[]);
  for (const i of issues) {
    if (i.pull_request || !i.user || before(i.created_at, ctx.since)) continue;
    sink.get(i.user.login).issues.push({ repo: repo.name, number: i.number, createdAt: i.created_at, closedAt: i.closed_at });
  }
  say(`  ${repo.full_name}: ${n} commits, ${np} PR`);
}
