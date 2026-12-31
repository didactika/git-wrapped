import { emptyEvents, repoAllowed, type PersonEvents, type WrappedConfig } from '@git-wrapped/core';
import {
  CONCURRENCY,
  MAX_REPOS,
  assertReadable,
  attempt,
  capRepos,
  limitNotice,
  mapLimit,
  shareOf,
  upstreamFirst,
} from '../../shared/common';
import { branchCounter, ofBranch, pickBranches } from '../../shared/branches';
import type { MergedHead } from '../../shared/branches.types';
import type { Step, Warn } from '../../shared/common.types';
import { mergeEvents } from '../../shared/merge';
import { GitHub } from './client';
import type { RepoInfo, CommitNode, Pull, Issue, Progress } from './client.types';

type Sink = (login: string) => PersonEvents;

/** Events split by user. */
function bag(): { people: Map<string, PersonEvents>; get: Sink } {
  const people = new Map<string, PersonEvents>();
  return {
    people,
    get: (login) => {
      let p = people.get(login);
      if (!p) {
        p = emptyEvents();
        p.langsEstimated = true;
        people.set(login, p);
      }
      return p;
    },
  };
}
function absorb(into: Map<string, PersonEvents>, part: Map<string, PersonEvents>): void {
  for (const [k, v] of part) into.set(k, mergeEvents(into.get(k) ?? emptyEvents(), v));
}

interface RepoRead {
  commits: number;
  /** Of them, those of other branches, and how many branches they come from. */
  branched: { commits: number; branches: number };
  denied: boolean;
  people: Map<string, PersonEvents>;
}

/** The commits of the other branches that are not in the default one and are not work already counted. */
async function readBranches(
  gh: GitHub,
  repo: RepoInfo,
  at: Step,
  base: CommitNode[],
  pulls: Pull[],
  since?: string,
): Promise<{ commits: CommitNode[]; branches: number }> {
  const out = { commits: [] as CommitNode[], branches: 0 };
  const listed = await ofBranch(at, () => gh.branches(repo, limitNotice(at, '10,000 branches')));
  const main = listed?.main;
  if (!listed || !main) return out;
  const tips = pickBranches(listed.tips, main, since, at);
  if (!tips.length) return out;
  const full = `${repo.owner}/${repo.name}`.toLowerCase();
  const merged: MergedHead[] = pulls
    .filter((p) => p.mergedAt && p.headRefOid)
    .map((p) => ({
      // The branch of a fork may have the same name as one of this repository.
      branch: p.headRepository?.nameWithOwner.toLowerCase() === full ? (p.headRefName ?? null) : null,
      sha: p.headRefOid as string,
      intoDefault: p.baseRefName === main,
    }));
  const counter = branchCounter(
    base,
    (c) => ({
      sha: c.oid,
      parents: c.parents.nodes?.map((p) => p.oid) ?? [],
      author: c.author?.user?.login ?? c.author?.name ?? '',
      authored: c.authoredDate,
      message: c.message,
    }),
    merged,
  );
  for (const tip of tips) {
    if (counter.known(tip)) continue;
    const read = await ofBranch(at, () =>
      gh.branchCommits(repo, main, tip.name, since, limitNotice(at, '10,000 commits in a branch')),
    );
    const fresh = counter.add(tip.name, read ?? []);
    if (fresh.length) out.branches++;
    out.commits.push(...fresh);
  }
  return out;
}

/** Reads a repository. `authorId` limits the commits to one person (personal mode). */
async function readRepo(
  gh: GitHub,
  source: string,
  repo: RepoInfo,
  sink: ReturnType<typeof bag>,
  opts: {
    since?: string;
    warn?: Warn;
    authorId?: string;
    loginOf?: (c: CommitNode) => string | undefined;
    /** Also the other branches; `pulls` tell which of them were already merged. */
    branches?: { pulls: Pull[] };
  },
): Promise<RepoRead> {
  const at = (step: string): Step => ({ source, repo: `${repo.owner}/${repo.name}`, step, warn: opts.warn });
  const shares = shareOf(
    await attempt(at('languages'), () => gh.languages(repo.owner, repo.name), {} as Record<string, number>),
  );
  let denied = false;
  const commits = await attempt(
    at('commits'),
    () =>
      gh.commits(repo, {
        since: opts.since,
        authorId: opts.authorId,
        onLimit: limitNotice(at('commits'), '100,000 commits'),
      }),
    [] as CommitNode[],
    [403, 404, 409, 451],
    () => {
      denied = true;
    },
  );
  const loginOf = opts.loginOf ?? ((c: CommitNode) => c.author?.user?.login);
  const other =
    opts.branches && !denied
      ? await readBranches(gh, repo, at('commits of other branches'), commits, opts.branches.pulls, opts.since)
      : { commits: [], branches: 0 };
  const all = [...commits, ...other.commits];
  for (const c of all) {
    const login = loginOf(c);
    if (!login) continue;
    const share: Record<string, number> = {};
    for (const [k, v] of Object.entries(shares)) share[k] = Math.round(c.additions * v);
    sink.get(login).commits.push({
      repo: repo.name,
      sha: c.oid,
      date: c.committedDate,
      additions: c.additions,
      deletions: c.deletions,
      files: c.changedFilesIfAvailable ?? 0,
      message: c.message,
      langs: share,
      merge: c.parents.totalCount > 1,
    });
  }
  return {
    commits: all.length,
    branched: { commits: other.commits.length, branches: other.branches },
    denied,
    people: sink.people,
  };
}

async function readCollaboration(
  gh: GitHub,
  source: string,
  repo: RepoInfo,
  sink: Sink,
  since?: string,
  warn?: Warn,
): Promise<Pull[]> {
  const at = (step: string): Step => ({ source, repo: `${repo.owner}/${repo.name}`, step, warn });
  const pulls = await attempt(
    at('pull requests and reviews'),
    () => gh.pulls(repo, since, limitNotice(at('pull requests and reviews'), '20,000 pull requests')),
    [] as Pull[],
  );
  for (const p of pulls) {
    const author = p.author?.login;
    const rv = p.reviews.nodes.filter((r) => r.author && r.author.login !== author && r.submittedAt);
    if (author) {
      const first = rv.map((r) => r.submittedAt as string).sort()[0] ?? null;
      sink(author).pulls.push({
        repo: repo.name,
        number: p.number,
        createdAt: p.createdAt,
        mergedAt: p.mergedAt,
        closedAt: p.closedAt,
        state: p.mergedAt ? 'merged' : p.state === 'OPEN' ? 'open' : 'closed',
        additions: p.additions,
        deletions: p.deletions,
        reviewers: [...new Set(rv.map((r) => (r.author as { login: string }).login))],
        firstReviewAt: first,
      });
    }
    for (const r of rv)
      sink((r.author as { login: string }).login).reviews.push({
        repo: repo.name,
        pr: p.number,
        date: r.submittedAt as string,
        state: r.state,
        author: author ?? '',
      });
  }
  const issues = await attempt(
    at('issues'),
    () => gh.issues(repo, since, limitNotice(at('issues'), '20,000 issues')),
    [] as Issue[],
  );
  for (const n of issues)
    if (n.author)
      sink(n.author.login).issues.push({
        repo: repo.name,
        number: n.number,
        createdAt: n.createdAt,
        closedAt: n.closedAt,
      });
  return pulls;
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
  const allowed = all.filter(
    (r) =>
      (opts.visibility === 'all' || !r.private) &&
      repoAllowed(src.repos, r.name, { archived: r.archived, fork: r.fork }),
  );
  const repos = capRepos(
    upstreamFirst(
      allowed,
      (r) => r.fork,
      (r) => `${r.owner}/${r.name}`,
    ),
    opts.maxRepos ?? MAX_REPOS,
    (r) => r.name,
    at,
  );
  say(`${source}: ${repos.length} repositories`);
  const read = await mapLimit(repos, CONCURRENCY, async (repo) => {
    const sink = bag();
    const pulls = await readCollaboration(gh, source, repo, sink.get, opts.since, opts.warn);
    const got = await readRepo(gh, source, repo, sink, {
      since: opts.since,
      warn: opts.warn,
      ...(src.repos.branches === 'all' ? { branches: { pulls } } : {}),
    });
    const { commits, branches } = got.branched;
    const branched = commits ? ` (${commits} in ${branches} other branches)` : '';
    say(`  ${repo.owner}/${repo.name}: ${got.commits} commits${branched}`);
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
  for (const org of opts.orgs ?? [])
    found.push(...(await gh.listOrgRepos(org, limitNotice(at, '10,000 repositories'))));
  if (!opts.orgs?.length) found.push(...(await gh.listViewerRepos(limitNotice(at, '10,000 repositories'))));
  const list = capRepos(
    upstreamFirst(
      found,
      (r) => r.fork,
      (r) => `${r.owner}/${r.name}`,
    ),
    opts.maxRepos ?? 1000,
    (r) => r.name,
    at,
  );
  say(`${list.length} repositories`);
  const mine = (login: string): boolean => login.toLowerCase() === me.login.toLowerCase();
  let n = 0;
  const read = await mapLimit(list, CONCURRENCY, async (repo) => {
    const sink = bag();
    // Default branch only: this runs in the browser with the person's own quota, which comparing branches would use up.
    const got = await readRepo(gh, source, repo, sink, {
      since: opts.since,
      warn,
      authorId: me.id,
      loginOf: () => me.login,
    });
    if (got.commits)
      await readCollaboration(
        gh,
        source,
        repo,
        (login) => (mine(login) ? sink.get(me.login) : emptyEvents()),
        opts.since,
        warn,
      );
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
