import { emptyEvents, repoAllowed, type PersonEvents, type WrappedConfig } from '@git-wrapped/core';
import { request, type Fetch } from './http';

export interface GitHubOptions {
  token: string;
  apiUrl?: string;
  graphqlUrl?: string;
  fetch?: Fetch;
}

export interface RepoInfo { owner: string; name: string; private: boolean; archived: boolean; fork: boolean }
type Progress = (msg: string) => void;

const COMMITS_Q = `query($owner:String!,$name:String!,$after:String,$since:GitTimestamp,$author:CommitAuthor){
  repository(owner:$owner,name:$name){
    defaultBranchRef{ target{ ... on Commit{ history(first:100,after:$after,since:$since,author:$author){
      pageInfo{hasNextPage endCursor}
      nodes{ oid committedDate additions deletions changedFilesIfAvailable message parents{totalCount} author{ name user{login} } }
    } } } }
  }
}`;

const PULLS_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    pullRequests(first:50,after:$after,orderBy:{field:CREATED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor}
      nodes{ number createdAt mergedAt closedAt state additions deletions author{login}
        reviews(first:50){ nodes{ author{login} submittedAt state } } }
    }
  }
}`;

const ISSUES_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    issues(first:100,after:$after,orderBy:{field:CREATED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor}
      nodes{ number createdAt closedAt author{login} }
    }
  }
}`;

interface CommitNode {
  oid: string; committedDate: string; additions: number; deletions: number; changedFilesIfAvailable: number | null; message: string;
  parents: { totalCount: number }; author: { name: string | null; user: { login: string } | null } | null;
}

export class GitHub {
  private f: Fetch;
  private api: string;
  private gqlUrl: string;
  constructor(private o: GitHubOptions) {
    this.f = o.fetch ?? fetch;
    this.api = o.apiUrl ?? 'https://api.github.com';
    this.gqlUrl = o.graphqlUrl ?? 'https://api.github.com/graphql';
  }
  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.o.token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'git-wrapped', 'Content-Type': 'application/json' };
  }
  async gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const res = await request(this.f, this.gqlUrl, { method: 'POST', headers: this.headers(), body: JSON.stringify({ query, variables }) });
    const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
    if (json.errors?.length && !json.data) throw new Error(`GraphQL: ${json.errors.map((e) => e.message).join('; ')}`);
    return json.data as T;
  }
  async rest<T>(path: string): Promise<T> {
    const res = await request(this.f, `${this.api}${path}`, { headers: this.headers() });
    return (await res.json()) as T;
  }
  async restPages<T>(path: string, max = 20): Promise<T[]> {
    const out: T[] = [];
    for (let page = 1; page <= max; page++) {
      const sep = path.includes('?') ? '&' : '?';
      const items = await this.rest<T[]>(`${path}${sep}per_page=100&page=${page}`);
      out.push(...items);
      if (items.length < 100) break;
    }
    return out;
  }
  async viewer(): Promise<{ login: string; id: string; name: string | null }> {
    const d = await this.gql<{ viewer: { login: string; id: string; name: string | null } }>('{ viewer { login id name } }', {});
    return d.viewer;
  }
  async listOrgRepos(org: string): Promise<RepoInfo[]> {
    const raw = await this.restPages<{ name: string; private: boolean; archived: boolean; fork: boolean; owner: { login: string } }>(`/orgs/${encodeURIComponent(org)}/repos?type=all`);
    return raw.map((r) => ({ owner: r.owner.login, name: r.name, private: r.private, archived: r.archived, fork: r.fork }));
  }
  async listUserRepos(login: string): Promise<RepoInfo[]> {
    const raw = await this.restPages<{ name: string; private: boolean; archived: boolean; fork: boolean; owner: { login: string } }>(`/users/${encodeURIComponent(login)}/repos?type=owner`);
    return raw.map((r) => ({ owner: r.owner.login, name: r.name, private: r.private, archived: r.archived, fork: r.fork }));
  }
  /** Repositories the signed-in account owns. With the `repo` scope this includes the private ones; without it, only the public ones. */
  async listViewerRepos(): Promise<RepoInfo[]> {
    const raw = await this.restPages<{ name: string; private: boolean; archived: boolean; fork: boolean; owner: { login: string } }>(`/user/repos?affiliation=owner`);
    return raw.map((r) => ({ owner: r.owner.login, name: r.name, private: r.private, archived: r.archived, fork: r.fork }));
  }
  async languages(owner: string, name: string): Promise<Record<string, number>> {
    try { return await this.rest<Record<string, number>>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/languages`); } catch { return {}; }
  }
  async commits(repo: RepoInfo, opts: { since?: string; authorId?: string } = {}): Promise<CommitNode[]> {
    const out: CommitNode[] = [];
    let after: string | null = null;
    for (let i = 0; i < 200; i++) {
      const d: { repository: { defaultBranchRef: { target: { history?: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: CommitNode[] } } } | null } | null } =
        await this.gql(COMMITS_Q, { owner: repo.owner, name: repo.name, after, since: opts.since ?? null, author: opts.authorId ? { id: opts.authorId } : null });
      const h = d.repository?.defaultBranchRef?.target?.history;
      if (!h) break;
      out.push(...h.nodes);
      if (!h.pageInfo.hasNextPage) break;
      after = h.pageInfo.endCursor;
    }
    return out;
  }
}

type Sink = (login: string) => PersonEvents;

function shareOf(langs: Record<string, number>): Record<string, number> {
  const total = Object.values(langs).reduce((t, v) => t + v, 0);
  const out: Record<string, number> = {};
  if (!total) return out;
  for (const [k, v] of Object.entries(langs)) out[k] = v / total;
  return out;
}

/** Recolecta una organización completa y reparte los eventos por usuario de GitHub. */
export async function collectGitHubOrg(
  gh: GitHub,
  src: Extract<WrappedConfig['sources'][number], { type: 'github' }>,
  opts: { visibility: 'public' | 'all'; since?: string; onProgress?: Progress; maxRepos?: number },
): Promise<Map<string, PersonEvents>> {
  const say = opts.onProgress ?? (() => {});
  const people = new Map<string, PersonEvents>();
  const sink: Sink = (login) => { let p = people.get(login); if (!p) { p = emptyEvents(); p.langsEstimated = true; people.set(login, p); } return p; };
  const all = await gh.listOrgRepos(src.org);
  const repos = all
    .filter((r) => (opts.visibility === 'all' || !r.private) && repoAllowed(src.repos, r.name, { archived: r.archived, fork: r.fork }))
    .slice(0, opts.maxRepos ?? 1000);
  say(`GitHub ${src.org}: ${repos.length} repositorios`);
  for (const repo of repos) {
    const fullName = `${repo.owner}/${repo.name}`;
    const shares = shareOf(await gh.languages(repo.owner, repo.name));
    const commits = await gh.commits(repo, { since: opts.since });
    for (const c of commits) {
      const login = c.author?.user?.login;
      if (!login) continue;
      const add = c.additions; const share: Record<string, number> = {};
      for (const [k, v] of Object.entries(shares)) share[k] = Math.round(add * v);
      sink(login).commits.push({ repo: repo.name, sha: c.oid, date: c.committedDate, additions: add, deletions: c.deletions, files: c.changedFilesIfAvailable ?? 0, message: c.message, langs: share, merge: c.parents.totalCount > 1 });
    }
    say(`  ${fullName}: ${commits.length} commits`);
    await collectPulls(gh, repo, sink, opts.since);
    await collectIssues(gh, repo, sink, opts.since);
  }
  return people;
}

async function collectPulls(gh: GitHub, repo: RepoInfo, sink: Sink, since?: string): Promise<void> {
  type Pull = { number: number; createdAt: string; mergedAt: string | null; closedAt: string | null; state: string; additions: number; deletions: number; author: { login: string } | null; reviews: { nodes: { author: { login: string } | null; submittedAt: string | null; state: string }[] } };
  let after: string | null = null;
  for (let i = 0; i < 40; i++) {
    let d: { repository: { pullRequests: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: Pull[] } } | null };
    try { d = await gh.gql(PULLS_Q, { owner: repo.owner, name: repo.name, after }); } catch { return; }
    const prs = d.repository?.pullRequests;
    if (!prs) return;
    for (const p of prs.nodes) {
      if (since && p.createdAt < since) return;
      const author = p.author?.login;
      const rv = p.reviews.nodes.filter((r) => r.author && r.author.login !== author && r.submittedAt);
      if (author) {
        const first = rv.map((r) => r.submittedAt as string).sort()[0] ?? null;
        sink(author).pulls.push({ repo: repo.name, number: p.number, createdAt: p.createdAt, mergedAt: p.mergedAt, closedAt: p.closedAt, state: p.mergedAt ? 'merged' : p.state === 'OPEN' ? 'open' : 'closed', additions: p.additions, deletions: p.deletions, reviewers: [...new Set(rv.map((r) => (r.author as { login: string }).login))], firstReviewAt: first });
      }
      for (const r of rv) sink((r.author as { login: string }).login).reviews.push({ repo: repo.name, pr: p.number, date: r.submittedAt as string, state: r.state, author: author ?? '' });
    }
    if (!prs.pageInfo.hasNextPage) return;
    after = prs.pageInfo.endCursor;
  }
}

async function collectIssues(gh: GitHub, repo: RepoInfo, sink: Sink, since?: string): Promise<void> {
  type Issue = { number: number; createdAt: string; closedAt: string | null; author: { login: string } | null };
  let after: string | null = null;
  for (let i = 0; i < 20; i++) {
    let d: { repository: { issues: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: Issue[] } } | null };
    try { d = await gh.gql(ISSUES_Q, { owner: repo.owner, name: repo.name, after }); } catch { return; }
    const is = d.repository?.issues;
    if (!is) return;
    for (const n of is.nodes) {
      if (since && n.createdAt < since) return;
      if (n.author) sink(n.author.login).issues.push({ repo: repo.name, number: n.number, createdAt: n.createdAt, closedAt: n.closedAt });
    }
    if (!is.pageInfo.hasNextPage) return;
    after = is.pageInfo.endCursor;
  }
}

/**
 * Modo personal, pensado para el navegador: calcula solo lo de quien tiene el token,
 * en todos los repositorios de las organizaciones indicadas (o los suyos si no se indica ninguna).
 */
export async function collectViewer(
  gh: GitHub,
  opts: { orgs?: string[]; since?: string; onProgress?: Progress; maxRepos?: number },
): Promise<{ login: string; name: string; events: PersonEvents }> {
  const say = opts.onProgress ?? (() => {});
  const me = await gh.viewer();
  const repos: RepoInfo[] = [];
  for (const org of opts.orgs ?? []) repos.push(...(await gh.listOrgRepos(org)));
  if (!opts.orgs?.length) repos.push(...(await gh.listViewerRepos()));
  const events = emptyEvents();
  events.langsEstimated = true;
  const sink: Sink = (login) => (login.toLowerCase() === me.login.toLowerCase() ? events : emptyEvents());
  const list = repos.filter((r) => !r.archived || true).slice(0, opts.maxRepos ?? 200);
  say(`${list.length} repositorios`);
  let n = 0;
  for (const repo of list) {
    n++;
    const shares = shareOf(await gh.languages(repo.owner, repo.name));
    const commits = await gh.commits(repo, { since: opts.since, authorId: me.id });
    for (const c of commits) {
      const share: Record<string, number> = {};
      for (const [k, v] of Object.entries(shares)) share[k] = Math.round(c.additions * v);
      events.commits.push({ repo: repo.name, sha: c.oid, date: c.committedDate, additions: c.additions, deletions: c.deletions, files: c.changedFilesIfAvailable ?? 0, message: c.message, langs: share, merge: c.parents.totalCount > 1 });
    }
    if (commits.length) { await collectPulls(gh, repo, sink, opts.since); await collectIssues(gh, repo, sink, opts.since); }
    say(`${n}/${list.length} ${repo.name}: ${commits.length} commits`);
  }
  return { login: me.login, name: me.name ?? me.login, events };
}
