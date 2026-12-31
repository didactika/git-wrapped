import { unique } from '../../shared/common';
import { HttpError, request, retrier, waiting, type Fetch } from '../../shared/http';
import { renewableToken } from '../../shared/token';
import type { BranchTip } from '../../shared/branches.types';
import { COMMITS_Q, BRANCHES_Q, COMPARE_Q, BRANCH_HISTORY_Q, PULLS_Q, REVIEWS_Q, ISSUES_Q } from './queries';
import type { RepoInfo, GitHubOptions, CommitNode, Page, Pull, Review, Issue } from './client.types';

type RawRepo = { name: string; private: boolean; archived: boolean; fork: boolean; owner: { login: string } };
/** Called when a page limit leaves data unread. */
type OnLimit = () => void;

const toRepo = (r: RawRepo): RepoInfo => ({
  owner: r.owner.login,
  name: r.name,
  private: r.private,
  archived: r.archived,
  fork: r.fork,
});

export const FIXED_APP_TOKEN =
  'The installation token of a GitHub App lasts one hour and this one was received already made (for example, with “app-client-id” of the GitHub Action), so it cannot be renewed. For longer collections, hand git-wrapped the credentials of the App in GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY, without a token.';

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
    const send = (token: string) =>
      this.f(input, {
        ...init,
        headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${token}` },
      });
    const token = await this.access();
    const res = await send(token);
    if (res.status !== 401 || typeof this.o.token === 'string') return res;
    return send(await this.access(token));
  };
  private async send(url: string, init: RequestInit): Promise<Response> {
    try {
      return await request(this.authorized, url, init, 3, waiting(this.o));
    } catch (e) {
      // An installation token that arrives already made (`ghs_`) cannot be renewed: say why it stopped working.
      if (
        e instanceof HttpError &&
        e.status === 401 &&
        typeof this.o.token === 'string' &&
        this.o.token.startsWith('ghs_')
      )
        e.message += `. ${FIXED_APP_TOKEN}`;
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
      const res = await this.send(this.gqlUrl, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ query, variables }),
      });
      const json = (await res.json()) as { data?: T; errors?: { message: string; type?: string }[] };
      const errors = json.errors ?? [];
      if (!errors.length) return json.data as T;
      const message = errors.map((e) => e.message).join('; ');
      const secondary = errors.some((e) => /secondary rate limit|submitted too quickly/i.test(e.message));
      // RATE_LIMITED says the quota is not enough, even with some points left: wait for it to reset.
      const exhausted = !secondary && errors.some((e) => e.type === 'RATE_LIMITED');
      const limited = secondary || exhausted;
      if (
        (limited || /something went wrong|timeout|loading/i.test(message)) &&
        (await retry({ headers: res.headers, limited, secondary, exhausted }))
      )
        continue;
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
    const d = await this.gql<{ viewer: { login: string; id: string; name: string | null } }>(
      '{ viewer { login id name } }',
      {},
    );
    return d.viewer;
  }
  async listOrgRepos(org: string, onLimit?: OnLimit): Promise<RepoInfo[]> {
    return (await this.restPages<RawRepo>(`/orgs/${encodeURIComponent(org)}/repos?type=all`, 100, onLimit)).map(toRepo);
  }
  async listUserRepos(login: string, onLimit?: OnLimit): Promise<RepoInfo[]> {
    return (await this.restPages<RawRepo>(`/users/${encodeURIComponent(login)}/repos?type=owner`, 100, onLimit)).map(
      toRepo,
    );
  }
  /** Repositories the signed-in account owns. With the `repo` scope this includes the private ones; without it, only the public ones. */
  async listViewerRepos(onLimit?: OnLimit): Promise<RepoInfo[]> {
    return (await this.restPages<RawRepo>(`/user/repos?affiliation=owner`, 100, onLimit)).map(toRepo);
  }
  languages(owner: string, name: string): Promise<Record<string, number>> {
    return this.rest<Record<string, number>>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/languages`,
    );
  }
  async commits(
    repo: RepoInfo,
    opts: { since?: string; authorId?: string; onLimit?: OnLimit } = {},
  ): Promise<CommitNode[]> {
    const out: CommitNode[] = [];
    let after: string | null = null;
    for (let i = 0; i < 1000; i++) {
      const d: {
        repository: {
          defaultBranchRef: { target: { history?: { pageInfo: Page; nodes: CommitNode[] } } } | null;
        } | null;
      } = await this.gql(COMMITS_Q, {
        owner: repo.owner,
        name: repo.name,
        after,
        since: opts.since ?? null,
        author: opts.authorId ? { id: opts.authorId } : null,
      });
      const h = d.repository?.defaultBranchRef?.target?.history;
      if (!h) return out;
      out.push(...h.nodes);
      if (!h.pageInfo.hasNextPage) return out;
      after = h.pageInfo.endCursor;
    }
    opts.onLimit?.();
    return out;
  }
  /** All the branches, with their newest commit, and the name of the default one. */
  async branches(repo: RepoInfo, onLimit?: OnLimit): Promise<{ main: string | null; tips: BranchTip[] }> {
    const tips: BranchTip[] = [];
    let main: string | null = null;
    let after: string | null = null;
    for (let i = 0; i < 100; i++) {
      const d: {
        repository: {
          defaultBranchRef: { name: string } | null;
          refs: { pageInfo: Page; nodes: { name: string; target: { oid?: string; committedDate?: string } }[] } | null;
        } | null;
      } = await this.gql(BRANCHES_Q, { owner: repo.owner, name: repo.name, after });
      main = d.repository?.defaultBranchRef?.name ?? null;
      const refs = d.repository?.refs;
      if (!refs) return { main, tips };
      for (const n of refs.nodes)
        if (n.target.oid) tips.push({ name: n.name, sha: n.target.oid, date: n.target.committedDate ?? '' });
      if (!refs.pageInfo.hasNextPage) return { main, tips };
      after = refs.pageInfo.endCursor;
    }
    onLimit?.();
    return { main, tips };
  }
  /**
   * The commits of `branch` that are not in `main`, since `since`. A branch with no common history cannot be compared:
   * its own history is read.
   */
  async branchCommits(
    repo: RepoInfo,
    main: string,
    branch: string,
    since?: string,
    onLimit?: OnLimit,
  ): Promise<CommitNode[]> {
    const vars = { owner: repo.owner, name: repo.name, head: `refs/heads/${branch}` };
    type Commits = { pageInfo: Page; nodes: CommitNode[] };
    const all = async (read: (after: string | null) => Promise<Commits | null>): Promise<CommitNode[] | null> => {
      const out: CommitNode[] = [];
      let after: string | null = null;
      for (let i = 0; i < 100; i++) {
        const page: Commits | null = await read(after);
        if (!page) return i ? out : null;
        out.push(...page.nodes);
        if (!page.pageInfo.hasNextPage) return out;
        after = page.pageInfo.endCursor;
      }
      onLimit?.();
      return out;
    };
    try {
      const ahead = await all(async (after) => {
        const d = await this.gql<{
          repository: { ref: { compare: { aheadBy: number; commits: Commits } | null } | null } | null;
        }>(COMPARE_Q, { ...vars, base: `refs/heads/${main}`, after });
        const c = d.repository?.ref?.compare;
        if (!c) return null;
        return c.aheadBy ? c.commits : { pageInfo: { hasNextPage: false, endCursor: '' }, nodes: [] };
      });
      if (ahead) return since ? ahead.filter((c) => Date.parse(c.committedDate) >= Date.parse(since)) : ahead;
    } catch (e) {
      if (!/common (ancestor|history)/i.test((e as Error).message)) throw e;
    }
    const own = await all(async (after) => {
      const d = await this.gql<{ repository: { ref: { target: { history?: Commits } } | null } | null }>(
        BRANCH_HISTORY_Q,
        { ...vars, after, since: since ?? null },
      );
      return d.repository?.ref?.target.history ?? null;
    });
    return own ?? [];
  }
  /** The PRs updated since `since`, with all their reviews. */
  async pulls(repo: RepoInfo, since?: string, onLimit?: OnLimit): Promise<Pull[]> {
    const out: Pull[] = [];
    let after: string | null = null;
    const done = () => unique(out, (p) => p.number);
    for (let i = 0; i < 400; i++) {
      const d: { repository: { pullRequests: { pageInfo: Page; nodes: Pull[] } } | null } = await this.gql(PULLS_Q, {
        owner: repo.owner,
        name: repo.name,
        after,
      });
      const prs = d.repository?.pullRequests;
      if (!prs) return done();
      for (const p of prs.nodes) {
        if (since && Date.parse(p.updatedAt ?? p.createdAt) < Date.parse(since)) return done();
        let page = p.reviews.pageInfo;
        for (let n = 0; page?.hasNextPage; n++) {
          if (n >= 50) {
            onLimit?.();
            break;
          }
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
      const d: { repository: { issues: { pageInfo: Page; nodes: Issue[] } } | null } = await this.gql(ISSUES_Q, {
        owner: repo.owner,
        name: repo.name,
        after,
      });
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
