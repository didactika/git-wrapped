import { emptyEvents, repoAllowed, type PersonEvents, type WrappedConfig } from '@git-wrapped/core';
import { CONCURRENCY, MAX_REPOS, assertReadable, attempt, capRepos, limitNotice, mapLimit, shareOf, upstreamFirst, unique, type Step, type Warn } from '../../shared/common';
import { HttpError, request, retrier, waiting, type Fetch, type RequestOptions } from '../../shared/http';
import { mergeEvents } from '../../shared/merge';
import { renewableToken, type TokenProvider } from '../../shared/token';

export interface GitHubOptions extends RequestOptions {
  /** The token or, if it expires, the function that asks for it again. */
  token: string | TokenProvider;
  apiUrl?: string;
  graphqlUrl?: string;
  fetch?: Fetch;
}

export interface RepoInfo { owner: string; name: string; private: boolean; archived: boolean; fork: boolean }
type Progress = (msg: string) => void;
type RawRepo = { name: string; private: boolean; archived: boolean; fork: boolean; owner: { login: string } };
type Page = { hasNextPage: boolean; endCursor: string };
/** Called when a page limit leaves data unread. */
type OnLimit = () => void;

const COMMITS_Q = `query($owner:String!,$name:String!,$after:String,$since:GitTimestamp,$author:CommitAuthor){
  repository(owner:$owner,name:$name){
    defaultBranchRef{ target{ ... on Commit{ history(first:100,after:$after,since:$since,author:$author){
      pageInfo{hasNextPage endCursor}
      nodes{ oid committedDate additions deletions changedFilesIfAvailable message parents{totalCount} author{ name user{login} } }
    } } } }
  }
}`;

// By update date: an old PR with a recent review or merge is among the first.
const PULLS_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    pullRequests(first:50,after:$after,orderBy:{field:UPDATED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor}
      nodes{ number createdAt updatedAt mergedAt closedAt state additions deletions author{login}
        reviews(first:100){ pageInfo{hasNextPage endCursor} nodes{ author{login} submittedAt state } } }
    }
  }
}`;

const REVIEWS_Q = `query($owner:String!,$name:String!,$number:Int!,$after:String){
  repository(owner:$owner,name:$name){
    pullRequest(number:$number){ reviews(first:100,after:$after){ pageInfo{hasNextPage endCursor} nodes{ author{login} submittedAt state } } }
  }
}`;

const ISSUES_Q = `query($owner:String!,$name:String!,$after:String){
  repository(owner:$owner,name:$name){
    issues(first:100,after:$after,orderBy:{field:UPDATED_AT,direction:DESC}){
      pageInfo{hasNextPage endCursor}
      nodes{ number createdAt updatedAt closedAt author{login} }
    }
  }
}`;

interface CommitNode {
  oid: string; committedDate: string; additions: number; deletions: number; changedFilesIfAvailable: number | null; message: string;
  parents: { totalCount: number }; author: { name: string | null; user: { login: string } | null } | null;
}
type Review = { author: { login: string } | null; submittedAt: string | null; state: string };
type Pull = { number: number; createdAt: string; updatedAt?: string; mergedAt: string | null; closedAt: string | null; state: string; additions: number; deletions: number; author: { login: string } | null; reviews: { pageInfo?: Page; nodes: Review[] } };
type Issue = { number: number; createdAt: string; updatedAt?: string; closedAt: string | null; author: { login: string } | null };

const toRepo = (r: RawRepo): RepoInfo => ({ owner: r.owner.login, name: r.name, private: r.private, archived: r.archived, fork: r.fork });

export const FIXED_APP_TOKEN = 'The installation token of a GitHub App lasts one hour and this one was received already made (for example, with “app-client-id” of the GitHub Action), so it cannot be renewed. For longer collections, hand git-wrapped the credentials of the App in GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY, without a token.';

export class GitHub {
  private f: Fetch;
  private api: string;
  private gqlUrl: string;
  private access: (rejected?: string) => Promise<string>;
  constructor(private o: GitHubOptions) {
    // A browser only lets `fetch` be called on its own global, never as a method of this class.
    this.f = o.fetch ?? ((input, init) => fetch(input, init));
    this.api = o.apiUrl ?? 'https://api.github.com';
    this.gqlUrl = o.graphqlUrl ?? 'https://api.github.com/graphql';
    const { token, now } = o;
    this.access = typeof token === 'string' ? async () => token : renewableToken(token, now);
  }
  /**
   * The credential is set on every attempt, also on the one after a long wait. A token that can be renewed and is
   * rejected is asked for again and the request is repeated only once.
   */
  private authorized: Fetch = async (input, init) => {
    const send = (token: string) => this.f(input, { ...init, headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${token}` } });
    const token = await this.access();
    const res = await send(token);
    if (res.status !== 401 || typeof this.o.token === 'string') return res;
    return send(await this.access(token));
  };
  private async send(url: string, init: RequestInit): Promise<Response> {
    try { return await request(this.authorized, url, init, 3, waiting(this.o)); } catch (e) {
      // An installation token that arrives already made (`ghs_`) cannot be renewed: say why it stopped working.
      if (e instanceof HttpError && e.status === 401 && typeof this.o.token === 'string' && this.o.token.startsWith('ghs_')) e.message += `. ${FIXED_APP_TOKEN}`;
      throw e;
    }
  }
  private headers(): Record<string, string> {
    return { Accept: 'application/vnd.github+json', 'User-Agent': 'git-wrapped', 'Content-Type': 'application/json' };
  }
  /** GraphQL answers 200 even when it fails: a rate limit or a passing failure is retried and no error is taken for “no data”. */
  async gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const retry = retrier(3, this.o);
    for (;;) {
      const res = await this.send(this.gqlUrl, { method: 'POST', headers: this.headers(), body: JSON.stringify({ query, variables }) });
      const json = (await res.json()) as { data?: T; errors?: { message: string; type?: string }[] };
      const errors = json.errors ?? [];
      if (!errors.length) return json.data as T;
      const message = errors.map((e) => e.message).join('; ');
      const secondary = errors.some((e) => /secondary rate limit|submitted too quickly/i.test(e.message));
      // RATE_LIMITED says the quota is not enough, even with some points left: wait for it to reset.
      const exhausted = !secondary && errors.some((e) => e.type === 'RATE_LIMITED');
      const limited = secondary || exhausted;
      if ((limited || /something went wrong|timeout|loading/i.test(message)) && await retry({ headers: res.headers, limited, secondary, exhausted })) continue;
      if (limited) throw new HttpError(429, this.gqlUrl, message, true);
      if (errors.every((e) => e.type === 'FORBIDDEN')) throw new HttpError(403, this.gqlUrl, message);
      if (errors.every((e) => e.type === 'NOT_FOUND')) throw new HttpError(404, this.gqlUrl, message);
      throw new Error(`GraphQL: ${message.slice(0, 300)}`);
    }
  }
  async rest<T>(path: string): Promise<T> {
    const res = await this.send(`${this.api}${path}`, { headers: this.headers() });
    return (await res.json()) as T;
  }
  async restPages<T>(path: string, max = 100, onLimit?: OnLimit): Promise<T[]> {
    const out: T[] = [];
    for (let page = 1; page <= max; page++) {
      const sep = path.includes('?') ? '&' : '?';
      const items = await this.rest<T[]>(`${path}${sep}per_page=100&page=${page}`);
      out.push(...items);
      if (items.length < 100) return out;
    }
    onLimit?.();
    return out;
  }
  async viewer(): Promise<{ login: string; id: string; name: string | null }> {
    const d = await this.gql<{ viewer: { login: string; id: string; name: string | null } }>('{ viewer { login id name } }', {});
    return d.viewer;
  }
  async listOrgRepos(org: string, onLimit?: OnLimit): Promise<RepoInfo[]> {
    return (await this.restPages<RawRepo>(`/orgs/${encodeURIComponent(org)}/repos?type=all`, 100, onLimit)).map(toRepo);
  }
  async listUserRepos(login: string, onLimit?: OnLimit): Promise<RepoInfo[]> {
    return (await this.restPages<RawRepo>(`/users/${encodeURIComponent(login)}/repos?type=owner`, 100, onLimit)).map(toRepo);
  }
  /** Repositories the signed-in account owns. With the `repo` scope this includes the private ones; without it, only the public ones. */
  async listViewerRepos(onLimit?: OnLimit): Promise<RepoInfo[]> {
    return (await this.restPages<RawRepo>(`/user/repos?affiliation=owner`, 100, onLimit)).map(toRepo);
  }
  languages(owner: string, name: string): Promise<Record<string, number>> {
    return this.rest<Record<string, number>>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/languages`);
  }
  async commits(repo: RepoInfo, opts: { since?: string; authorId?: string; onLimit?: OnLimit } = {}): Promise<CommitNode[]> {
    const out: CommitNode[] = [];
    let after: string | null = null;
    for (let i = 0; i < 1000; i++) {
      const d: { repository: { defaultBranchRef: { target: { history?: { pageInfo: Page; nodes: CommitNode[] } } } | null } | null } =
        await this.gql(COMMITS_Q, { owner: repo.owner, name: repo.name, after, since: opts.since ?? null, author: opts.authorId ? { id: opts.authorId } : null });
      const h = d.repository?.defaultBranchRef?.target?.history;
      if (!h) return out;
      out.push(...h.nodes);
      if (!h.pageInfo.hasNextPage) return out;
      after = h.pageInfo.endCursor;
    }
    opts.onLimit?.();
    return out;
  }
  /** The PRs updated since `since`, with all their reviews. */
  async pulls(repo: RepoInfo, since?: string, onLimit?: OnLimit): Promise<Pull[]> {
    const out: Pull[] = [];
    let after: string | null = null;
    const done = () => unique(out, (p) => p.number);
    for (let i = 0; i < 400; i++) {
      const d: { repository: { pullRequests: { pageInfo: Page; nodes: Pull[] } } | null } = await this.gql(PULLS_Q, { owner: repo.owner, name: repo.name, after });
      const prs = d.repository?.pullRequests;
      if (!prs) return done();
      for (const p of prs.nodes) {
        if (since && Date.parse(p.updatedAt ?? p.createdAt) < Date.parse(since)) return done();
        let page = p.reviews.pageInfo;
        for (let n = 0; page?.hasNextPage; n++) {
          if (n >= 50) { onLimit?.(); break; }
          const more: { repository: { pullRequest: { reviews: { pageInfo: Page; nodes: Review[] } } | null } | null } =
            await this.gql(REVIEWS_Q, { owner: repo.owner, name: repo.name, number: p.number, after: page.endCursor });
          const r = more.repository?.pullRequest?.reviews;
          if (!r) break;
          p.reviews.nodes.push(...r.nodes);
          page = r.pageInfo;
        }
        out.push(p);
      }
      if (!prs.pageInfo.hasNextPage) return done();
      after = prs.pageInfo.endCursor;
    }
    onLimit?.();
    return done();
  }
  async issues(repo: RepoInfo, since?: string, onLimit?: OnLimit): Promise<Issue[]> {
    const out: Issue[] = [];
    let after: string | null = null;
    const done = () => unique(out, (n) => n.number);
    for (let i = 0; i < 200; i++) {
      const d: { repository: { issues: { pageInfo: Page; nodes: Issue[] } } | null } = await this.gql(ISSUES_Q, { owner: repo.owner, name: repo.name, after });
      const is = d.repository?.issues;
      if (!is) return done();
      for (const n of is.nodes) {
        if (since && Date.parse(n.updatedAt ?? n.createdAt) < Date.parse(since)) return done();
        out.push(n);
      }
      if (!is.pageInfo.hasNextPage) return done();
      after = is.pageInfo.endCursor;
    }
    onLimit?.();
    return done();
  }
}

type Sink = (login: string) => PersonEvents;

/** Events split by user. */
function bag(): { people: Map<string, PersonEvents>; get: Sink } {
  const people = new Map<string, PersonEvents>();
  return { people, get: (login) => { let p = people.get(login); if (!p) { p = emptyEvents(); p.langsEstimated = true; people.set(login, p); } return p; } };
}
function absorb(into: Map<string, PersonEvents>, part: Map<string, PersonEvents>): void {
  for (const [k, v] of part) into.set(k, mergeEvents(into.get(k) ?? emptyEvents(), v));
}

interface RepoRead { commits: number; denied: boolean; people: Map<string, PersonEvents> }

/** Reads a repository. `authorId` limits the commits to one person (personal mode). */
async function readRepo(gh: GitHub, source: string, repo: RepoInfo, sink: ReturnType<typeof bag>, opts: { since?: string; warn?: Warn; authorId?: string; loginOf?: (c: CommitNode) => string | undefined }): Promise<RepoRead> {
  const at = (step: string): Step => ({ source, repo: `${repo.owner}/${repo.name}`, step, warn: opts.warn });
  const shares = shareOf(await attempt(at('languages'), () => gh.languages(repo.owner, repo.name), {} as Record<string, number>));
  let denied = false;
  const commits = await attempt(at('commits'), () => gh.commits(repo, { since: opts.since, authorId: opts.authorId, onLimit: limitNotice(at('commits'), '100,000 commits') }), [] as CommitNode[], [403, 404, 409, 451], () => { denied = true; });
  const loginOf = opts.loginOf ?? ((c: CommitNode) => c.author?.user?.login);
  for (const c of commits) {
    const login = loginOf(c);
    if (!login) continue;
    const share: Record<string, number> = {};
    for (const [k, v] of Object.entries(shares)) share[k] = Math.round(c.additions * v);
    sink.get(login).commits.push({ repo: repo.name, sha: c.oid, date: c.committedDate, additions: c.additions, deletions: c.deletions, files: c.changedFilesIfAvailable ?? 0, message: c.message, langs: share, merge: c.parents.totalCount > 1 });
  }
  return { commits: commits.length, denied, people: sink.people };
}

async function readCollaboration(gh: GitHub, source: string, repo: RepoInfo, sink: Sink, since?: string, warn?: Warn): Promise<void> {
  const at = (step: string): Step => ({ source, repo: `${repo.owner}/${repo.name}`, step, warn });
  const pulls = await attempt(at('pull requests and reviews'), () => gh.pulls(repo, since, limitNotice(at('pull requests and reviews'), '20,000 pull requests')), [] as Pull[]);
  for (const p of pulls) {
    const author = p.author?.login;
    const rv = p.reviews.nodes.filter((r) => r.author && r.author.login !== author && r.submittedAt);
    if (author) {
      const first = rv.map((r) => r.submittedAt as string).sort()[0] ?? null;
      sink(author).pulls.push({ repo: repo.name, number: p.number, createdAt: p.createdAt, mergedAt: p.mergedAt, closedAt: p.closedAt, state: p.mergedAt ? 'merged' : p.state === 'OPEN' ? 'open' : 'closed', additions: p.additions, deletions: p.deletions, reviewers: [...new Set(rv.map((r) => (r.author as { login: string }).login))], firstReviewAt: first });
    }
    for (const r of rv) sink((r.author as { login: string }).login).reviews.push({ repo: repo.name, pr: p.number, date: r.submittedAt as string, state: r.state, author: author ?? '' });
  }
  const issues = await attempt(at('issues'), () => gh.issues(repo, since, limitNotice(at('issues'), '20,000 issues')), [] as Issue[]);
  for (const n of issues) if (n.author) sink(n.author.login).issues.push({ repo: repo.name, number: n.number, createdAt: n.createdAt, closedAt: n.closedAt });
}

/** Collects a whole organisation and splits the events by GitHub user. */
export async function collectGitHubOrg(
  gh: GitHub,
  src: Extract<WrappedConfig['sources'][number], { type: 'github' }>,
  opts: { visibility: 'public' | 'all'; since?: string; onProgress?: Progress; maxRepos?: number; warn?: Warn },
): Promise<Map<string, PersonEvents>> {
  const say = opts.onProgress ?? (() => {});
  const source = `GitHub ${src.org}`;
  const at: Step = { source, step: 'repositories', warn: opts.warn };
  const all = await attempt(at, () => gh.listOrgRepos(src.org, limitNotice(at, '10,000 repositories')));
  const allowed = all.filter((r) => (opts.visibility === 'all' || !r.private) && repoAllowed(src.repos, r.name, { archived: r.archived, fork: r.fork }));
  const repos = capRepos(upstreamFirst(allowed, (r) => r.fork, (r) => `${r.owner}/${r.name}`), opts.maxRepos ?? MAX_REPOS, (r) => r.name, at);
  say(`${source}: ${repos.length} repositories`);
  const read = await mapLimit(repos, CONCURRENCY, async (repo) => {
    const sink = bag();
    const got = await readRepo(gh, source, repo, sink, { since: opts.since, warn: opts.warn });
    await readCollaboration(gh, source, repo, sink.get, opts.since, opts.warn);
    say(`  ${repo.owner}/${repo.name}: ${got.commits} commits`);
    return got;
  });
  assertReadable(source, read.filter((r) => r.denied).length, repos.length);
  const people = new Map<string, PersonEvents>();
  for (const r of read) absorb(people, r.people);
  return people;
}

/**
 * Personal mode, meant for the browser: computes only what belongs to the token holder,
 * in all the repositories of the given organisations (or their own if none is given).
 */
export async function collectViewer(
  gh: GitHub,
  opts: { orgs?: string[]; since?: string; onProgress?: Progress; maxRepos?: number; warn?: Warn },
): Promise<{ login: string; name: string; events: PersonEvents }> {
  const say = opts.onProgress ?? (() => {});
  const warn: Warn = opts.warn ?? ((n) => say(`warning: ${n.repo ?? n.source}, ${n.step}: ${n.reason}`));
  const me = await gh.viewer();
  const source = 'GitHub';
  const at: Step = { source, step: 'repositories', warn };
  const found: RepoInfo[] = [];
  for (const org of opts.orgs ?? []) found.push(...(await gh.listOrgRepos(org, limitNotice(at, '10,000 repositories'))));
  if (!opts.orgs?.length) found.push(...(await gh.listViewerRepos(limitNotice(at, '10,000 repositories'))));
  const list = capRepos(upstreamFirst(found, (r) => r.fork, (r) => `${r.owner}/${r.name}`), opts.maxRepos ?? 1000, (r) => r.name, at);
  say(`${list.length} repositories`);
  const mine = (login: string): boolean => login.toLowerCase() === me.login.toLowerCase();
  let n = 0;
  const read = await mapLimit(list, CONCURRENCY, async (repo) => {
    const sink = bag();
    const got = await readRepo(gh, source, repo, sink, { since: opts.since, warn, authorId: me.id, loginOf: () => me.login });
    if (got.commits) await readCollaboration(gh, source, repo, (login) => (mine(login) ? sink.get(me.login) : emptyEvents()), opts.since, warn);
    say(`${++n}/${list.length} ${repo.name}: ${got.commits} commits`);
    return got;
  });
  assertReadable(source, read.filter((r) => r.denied).length, list.length);
  const people = new Map<string, PersonEvents>();
  for (const r of read) absorb(people, r.people);
  const events = people.get(me.login) ?? emptyEvents();
  events.langsEstimated = true;
  return { login: me.login, name: me.name ?? me.login, events };
}
