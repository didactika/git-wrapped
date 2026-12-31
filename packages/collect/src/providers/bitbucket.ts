import { repoAllowed, originOf, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import {
  ApiClient,
  CONCURRENCY,
  MAX_REPOS,
  Sink,
  UNAVAILABLE,
  assertReadable,
  attempt,
  basicAuth,
  before,
  capRepos,
  langsFromFiles,
  limitNotice,
  mapLimit,
  upstreamFirst,
  unique,
} from '../shared/common';
import type { CollectContext, CollectResult, Step } from '../shared/common.types';
import { type Fetch, waiting } from '../shared/http';
import type { RequestOptions } from '../shared/http.types';

// ------------------------------------------------------------------ Bitbucket Cloud (API 2.0)

export interface BitbucketOptions extends RequestOptions {
  token: string;
  user?: string;
  apiUrl?: string;
  fetch?: Fetch;
}

interface Page<T> {
  values: T[];
  next?: string;
}
interface BbUser {
  nickname?: string;
  display_name?: string;
  account_id?: string;
  uuid?: string;
}
interface BbRepo {
  slug: string;
  full_name: string;
  is_private: boolean;
  parent?: unknown;
  has_issues?: boolean;
  mainbranch?: { name: string } | null;
}
interface BbCommit {
  hash: string;
  date: string;
  message: string;
  author: { raw: string; user?: BbUser };
  parents: { hash: string }[];
}
interface BbStat {
  lines_added: number;
  lines_removed: number;
  new?: { path: string } | null;
  old?: { path: string } | null;
}
interface BbParticipant {
  user: BbUser;
  role: string;
  approved: boolean;
  participated_on?: string | null;
}
interface BbPull {
  id: number;
  state: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED';
  created_on: string;
  updated_on: string;
  author: BbUser;
  reviewers?: BbUser[];
  participants?: BbParticipant[];
}
interface BbIssue {
  id: number;
  state: string;
  created_on: string;
  updated_on: string;
  reporter?: BbUser;
}
interface BbPipeline {
  uuid?: string;
  state: { name: string; result?: { name: string } };
  created_on: string;
  completed_on?: string | null;
  build_seconds_used?: number;
  target?: { commit?: { hash: string }; ref_name?: string };
  creator?: BbUser;
}

/** The identity of an account is its `account_id`: each person chooses the nickname and it is not unique, so it only serves to be shown. */
export const bbLogin = (u?: BbUser | null): string | undefined => u?.account_id || undefined;
const bbName = (u?: BbUser | null): string | undefined => u?.display_name || u?.nickname;

export class Bitbucket {
  readonly api: ApiClient;
  constructor(o: BitbucketOptions) {
    const auth = o.user ? basicAuth(o.user, o.token) : `Bearer ${o.token}`;
    this.api = new ApiClient({
      base: o.apiUrl ?? 'https://api.bitbucket.org/2.0',
      headers: { Authorization: auth, Accept: 'application/json' },
      fetch: o.fetch,
      ...waiting(o),
    });
  }
  /** Pages linked by `next` (which must be of the same origin as the API). */
  async pages<T>(path: string, max = 100, done?: (page: T[]) => boolean, onLimit?: () => void): Promise<T[]> {
    const out: T[] = [];
    let next: string | undefined = path;
    for (let i = 0; i < max && next; i++) {
      const p: Page<T> = await this.api.json<Page<T>>(next);
      out.push(...(p.values ?? []));
      next = !p.values?.length || done?.(p.values) ? undefined : p.next;
    }
    if (next) onLimit?.();
    return out;
  }
}

export async function collectBitbucket(src: SourceOf<'bitbucket'>, ctx: CollectContext): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token) throw new Error(`The variable ${src.token_env} with a Bitbucket Cloud token is missing.`);
  const user = src.user_env ? ctx.env[src.user_env] : undefined;
  if (src.user_env && !user)
    throw new Error(
      `The variable ${src.user_env} with the Bitbucket Cloud user (e-mail of the Atlassian account) is missing.`,
    );
  return collectBitbucketWith(
    new Bitbucket({ token, user, fetch: ctx.fetch, ...waiting(ctx) }),
    src.workspace,
    src.repos,
    src.line_stats,
    ctx,
  );
}

export async function collectBitbucketWith(
  bb: Bitbucket,
  workspace: string,
  filter: RepoFilter,
  lineStats: boolean,
  ctx: CollectContext,
): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink('bitbucket', 'bitbucket.org', false);
  const ws = encodeURIComponent(workspace);
  const source = `Bitbucket ${workspace}`;
  const top: Step = { source, step: 'repositories', warn: ctx.warn };
  const all = await attempt(top, () =>
    bb.pages<BbRepo>(`/repositories/${ws}?pagelen=100`, 100, undefined, limitNotice(top, '10,000 repositories')),
  );
  const allowed = all.filter(
    (r) => (ctx.visibility === 'all' || !r.is_private) && repoAllowed(filter, r.slug, { fork: !!r.parent }),
  );
  const repos = capRepos(
    upstreamFirst(
      allowed,
      (r) => !!r.parent,
      (r) => r.slug,
    ),
    ctx.maxRepos ?? MAX_REPOS,
    (r) => r.slug,
    top,
  );
  say(`${source}: ${repos.length} repositories`);
  const read = await mapLimit(repos, CONCURRENCY, async (repo) => {
    const part = sink.part();
    const base = `/repositories/${ws}/${encodeURIComponent(repo.slug)}`;
    const branch = repo.mainbranch?.name ? `/${encodeURIComponent(repo.mainbranch.name)}` : '';
    const at = (step: string): Step => ({ source, repo: repo.full_name, step, warn: ctx.warn });
    let denied = false;
    const commits = await attempt(
      at('commits'),
      () =>
        bb.pages<BbCommit>(
          `${base}/commits${branch}?pagelen=100`,
          1000,
          (pg) => before(pg[pg.length - 1]?.date, ctx.since),
          limitNotice(at('commits'), '100,000 commits'),
        ),
      [] as BbCommit[],
      [403, 404],
      () => {
        denied = true;
      },
    );
    const owner = new Map<string, string>();
    let n = 0;
    for (const c of commits) {
      if (before(c.date, ctx.since)) continue;
      const login = bbLogin(c.author.user);
      if (!login) {
        part.miss(c.author.raw);
        continue;
      }
      part.name(login, bbName(c.author.user));
      owner.set(c.hash, login);
      const merge = c.parents.length > 1;
      let add = 0;
      let del = 0;
      let files = 0;
      let langs: Record<string, number> = {};
      if (lineStats && !merge) {
        const stats = await attempt(
          at('commit lines'),
          () =>
            bb.pages<BbStat>(
              `${base}/diffstat/${c.hash}?pagelen=500`,
              40,
              undefined,
              limitNotice(at('commit lines'), '20,000 files in a commit'),
            ),
          [] as BbStat[],
        );
        const per = stats.map((s) => ({ path: s.new?.path ?? s.old?.path ?? '', additions: s.lines_added ?? 0 }));
        add = stats.reduce((t, s) => t + (s.lines_added ?? 0), 0);
        del = stats.reduce((t, s) => t + (s.lines_removed ?? 0), 0);
        files = stats.length;
        langs = langsFromFiles(per);
      }
      part
        .get(login)
        .commits.push({
          repo: repo.slug,
          sha: c.hash,
          date: c.date,
          additions: add,
          deletions: del,
          files,
          message: c.message,
          langs,
          merge,
        });
      n++;
    }
    const states = ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'].map((s) => `state=${s}`).join('&');
    // By update date: an old PR reviewed or merged in the period counts too.
    const pullsRead = await attempt(
      at('pull requests'),
      () =>
        bb.pages<BbPull>(
          `${base}/pullrequests?${states}&sort=-updated_on&pagelen=50`,
          400,
          (pg) => before(pg[pg.length - 1]?.updated_on, ctx.since),
          limitNotice(at('pull requests'), '20,000 pull requests'),
        ),
      [] as BbPull[],
    );
    const pulls = unique(pullsRead, (p) => p.id);
    let np = 0;
    for (const p of pulls) {
      const author = bbLogin(p.author);
      if (!author || before(p.updated_on, ctx.since)) continue;
      part.name(author, bbName(p.author));
      for (const r of p.reviewers ?? []) if (bbLogin(r)) part.name(bbLogin(r) as string, bbName(r));
      const revs = (p.participants ?? []).filter(
        (x) =>
          x.role === 'REVIEWER' && bbLogin(x.user) && bbLogin(x.user) !== author && (x.approved || x.participated_on),
      );
      const listed = (p.reviewers ?? []).map(bbLogin).filter((l): l is string => !!l && l !== author);
      const reviewers = [...new Set([...revs.map((x) => bbLogin(x.user) as string), ...listed])];
      const first =
        revs
          .map((x) => x.participated_on)
          .filter((d): d is string => !!d)
          .sort()[0] ?? null;
      const open = p.state === 'OPEN';
      part.get(author).pulls.push({
        repo: repo.slug,
        number: p.id,
        createdAt: p.created_on,
        mergedAt: p.state === 'MERGED' ? p.updated_on : null,
        closedAt: open ? null : p.updated_on,
        state: p.state === 'MERGED' ? 'merged' : open ? 'open' : 'closed',
        additions: 0,
        deletions: 0,
        reviewers,
        firstReviewAt: first,
      });
      for (const x of revs) {
        part.name(bbLogin(x.user) as string, bbName(x.user));
        part
          .get(bbLogin(x.user) as string)
          .reviews.push({
            repo: repo.slug,
            pr: p.id,
            date: x.participated_on ?? p.updated_on,
            state: x.approved ? 'APPROVED' : 'REVIEWER',
            author,
          });
      }
      np++;
    }
    const issuesRead =
      repo.has_issues === false
        ? []
        : await attempt(
            at('issues'),
            () =>
              bb.pages<BbIssue>(
                `${base}/issues?sort=-updated_on&pagelen=100`,
                200,
                (pg) => before(pg[pg.length - 1]?.updated_on, ctx.since),
                limitNotice(at('issues'), '20,000 issues'),
              ),
            [] as BbIssue[],
          );
    const issues = unique(issuesRead, (i) => i.id);
    for (const i of issues) {
      const login = bbLogin(i.reporter);
      if (!login || before(i.updated_on, ctx.since)) continue;
      const closed = ['resolved', 'closed', 'invalid', 'wontfix', 'duplicate'].includes(i.state);
      part
        .get(login)
        .issues.push({
          repo: repo.slug,
          number: i.id,
          createdAt: i.created_on,
          closedAt: closed ? i.updated_on : null,
        });
    }
    const pipes = (
      await attempt(
        at('pipelines'),
        () =>
          bb.pages<BbPipeline>(
            `${base}/pipelines/?sort=-created_on&pagelen=100`,
            200,
            (pg) => before(pg[pg.length - 1]?.created_on, ctx.since),
            limitNotice(at('pipelines'), '20,000 pipelines'),
          ),
        [] as BbPipeline[],
      )
    )
      .filter((p) => !before(p.created_on, ctx.since) && p.state.name === 'COMPLETED')
      .sort((a, b) => (a.created_on < b.created_on ? -1 : 1));
    const lastByRef = new Map<string, string>();
    for (const p of unique(pipes, (x) => x.uuid)) {
      const who = (p.target?.commit?.hash && owner.get(p.target.commit.hash)) || bbLogin(p.creator);
      const res = p.state.result?.name;
      const status = res === 'SUCCESSFUL' ? 'success' : res === 'FAILED' || res === 'ERROR' ? 'failed' : 'other';
      const ref = p.target?.ref_name ?? '';
      if (who)
        part
          .get(who)
          .pipelines.push({
            repo: repo.slug,
            date: p.created_on,
            status,
            durationSec: p.build_seconds_used,
            fixed: status === 'success' && lastByRef.get(ref) === 'failed',
          });
      if (status !== 'other') lastByRef.set(ref, status);
    }
    say(`  ${repo.full_name}: ${n} commits, ${np} PR`);
    return { part, denied };
  });
  assertReadable(source, read.filter((r) => r.denied).length, repos.length);
  for (const r of read) sink.absorb(r.part);
  return sink.result();
}

// ------------------------------------------------------------------ Bitbucket Server / Data Center (REST 1.0)

export interface BitbucketServerOptions extends RequestOptions {
  host: string;
  contextPath?: string;
  token: string;
  insecure?: boolean;
  fetch?: Fetch;
}

interface SvPage<T> {
  values: T[];
  isLastPage: boolean;
  nextPageStart?: number;
}
interface SvUser {
  slug?: string;
  name?: string;
  displayName?: string;
}
interface SvRepo {
  slug: string;
  name: string;
  project: { key: string };
  public?: boolean;
  archived?: boolean;
  origin?: unknown;
}
interface SvCommit {
  id: string;
  authorTimestamp: number;
  committerTimestamp?: number;
  message: string;
  author: { name: string; emailAddress?: string; slug?: string; displayName?: string };
  parents?: { id: string }[];
}
interface SvPull {
  id: number;
  state: 'OPEN' | 'MERGED' | 'DECLINED';
  createdDate: number;
  updatedDate: number;
  closedDate?: number;
  author: { user: SvUser };
  reviewers?: { user: SvUser; approved: boolean; status?: string }[];
}

export class BitbucketServer {
  readonly api: ApiClient;
  constructor(o: BitbucketServerOptions) {
    this.api = new ApiClient({
      base: `${originOf(o.host, o.insecure)}${o.contextPath ?? ''}/rest/api/1.0`,
      headers: { Authorization: `Bearer ${o.token}`, Accept: 'application/json' },
      fetch: o.fetch,
      ...waiting(o),
    });
  }
  /** Pages by `start` and `limit` up to `isLastPage`. */
  async pages<T>(path: string, max = 1000, done?: (page: T[]) => boolean, onLimit?: () => void): Promise<T[]> {
    const out: T[] = [];
    let start = 0;
    const sep = path.includes('?') ? '&' : '?';
    for (let i = 0; i < max; i++) {
      const p: SvPage<T> = await this.api.json<SvPage<T>>(`${path}${sep}limit=100&start=${start}`);
      out.push(...(p.values ?? []));
      if (p.isLastPage || p.nextPageStart === undefined || done?.(p.values)) return out;
      start = p.nextPageStart;
    }
    onLimit?.();
    return out;
  }
}

const svLogin = (u?: { slug?: string } | null): string | undefined => u?.slug?.toLowerCase();

export async function collectBitbucketServer(
  src: SourceOf<'bitbucket-server'>,
  ctx: CollectContext,
): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token)
    throw new Error(
      `The variable ${src.token_env} with a Bitbucket Server HTTP access token (${src.host}) is missing.`,
    );
  return collectBitbucketServerWith(
    new BitbucketServer({
      host: src.host,
      contextPath: src.context_path,
      token,
      insecure: src.insecure,
      fetch: ctx.fetch,
      ...waiting(ctx),
    }),
    src.host,
    src.projects,
    src.repos,
    ctx,
  );
}

export async function collectBitbucketServerWith(
  bs: BitbucketServer,
  host: string,
  projects: string[],
  filter: RepoFilter,
  ctx: CollectContext,
): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink('bitbucket-server', host, false);
  const ms = (t: number | undefined) => (t === undefined ? null : new Date(t).toISOString());
  for (const project of projects) {
    const source = `Bitbucket ${host}/${project}`;
    const top: Step = { source, step: 'repositories', warn: ctx.warn };
    const all = await attempt(top, () =>
      bs.pages<SvRepo>(
        `/projects/${encodeURIComponent(project)}/repos`,
        100,
        undefined,
        limitNotice(top, '10,000 repositories'),
      ),
    );
    const allowed = all.filter(
      (r) =>
        (ctx.visibility === 'all' || r.public === true) &&
        repoAllowed(filter, r.slug, { archived: r.archived, fork: !!r.origin }),
    );
    const repos = capRepos(
      upstreamFirst(
        allowed,
        (r) => !!r.origin,
        (r) => r.slug,
      ),
      ctx.maxRepos ?? MAX_REPOS,
      (r) => r.slug,
      top,
    );
    say(`${source}: ${repos.length} repositories`);
    const read = await mapLimit(repos, CONCURRENCY, async (repo) => {
      const part = sink.part();
      const base = `/projects/${encodeURIComponent(project)}/repos/${encodeURIComponent(repo.slug)}`;
      const at = (step: string): Step => ({ source, repo: `${project}/${repo.slug}`, step, warn: ctx.warn });
      let denied = false;
      // Bitbucket Server answers 401 to whoever has no permission on a repository.
      const commits = await attempt(
        at('commits'),
        () =>
          bs.pages<SvCommit>(
            `${base}/commits`,
            1000,
            (pg) => !!ctx.since && (pg[pg.length - 1]?.authorTimestamp ?? Infinity) < Date.parse(ctx.since),
            limitNotice(at('commits'), '100,000 commits'),
          ),
        [] as SvCommit[],
        [401, 403, 404, 409],
        () => {
          denied = true;
        },
      );
      let n = 0;
      for (const c of commits) {
        const date = ms(c.committerTimestamp ?? c.authorTimestamp) as string;
        if (before(date, ctx.since)) continue;
        const login = svLogin(c.author);
        if (!login) {
          part.miss(`${c.author.name}${c.author.emailAddress ? ` <${c.author.emailAddress}>` : ''}`);
          continue;
        }
        part.name(login, c.author.displayName);
        part
          .get(login)
          .commits.push({
            repo: repo.slug,
            sha: c.id,
            date,
            additions: 0,
            deletions: 0,
            files: 0,
            message: c.message,
            merge: (c.parents?.length ?? 0) > 1,
          });
        n++;
      }
      // The API only sorts by creation: all are read and those untouched since `since` are discarded.
      const pulls = await attempt(
        at('pull requests'),
        () =>
          bs.pages<SvPull>(
            `${base}/pull-requests?state=ALL&order=NEWEST`,
            200,
            undefined,
            limitNotice(at('pull requests'), '20,000 pull requests'),
          ),
        [] as SvPull[],
        [401, ...UNAVAILABLE],
      );
      for (const p of unique(pulls, (x) => x.id)) {
        const author = svLogin(p.author.user);
        const created = ms(p.createdDate) as string;
        if (!author || before(ms(p.updatedDate), ctx.since)) continue;
        part.name(author, p.author.user.displayName);
        const revs = (p.reviewers ?? []).filter(
          (r) => svLogin(r.user) && svLogin(r.user) !== author && (r.approved || r.status === 'NEEDS_WORK'),
        );
        const open = p.state === 'OPEN';
        part.get(author).pulls.push({
          repo: repo.slug,
          number: p.id,
          createdAt: created,
          mergedAt: p.state === 'MERGED' ? ms(p.closedDate ?? p.updatedDate) : null,
          closedAt: open ? null : ms(p.closedDate ?? p.updatedDate),
          state: p.state === 'MERGED' ? 'merged' : open ? 'open' : 'closed',
          additions: 0,
          deletions: 0,
          reviewers: [...new Set(revs.map((r) => svLogin(r.user) as string))],
          firstReviewAt: null,
        });
        for (const r of revs) {
          part.name(svLogin(r.user) as string, r.user.displayName);
          part
            .get(svLogin(r.user) as string)
            .reviews.push({
              repo: repo.slug,
              pr: p.id,
              date: ms(p.updatedDate) as string,
              state: r.approved ? 'APPROVED' : 'NEEDS_WORK',
              author,
            });
        }
      }
      say(`  ${project}/${repo.slug}: ${n} commits, ${pulls.length} PR`);
      return { part, denied };
    });
    assertReadable(source, read.filter((r) => r.denied).length, repos.length);
    for (const r of read) sink.absorb(r.part);
  }
  return sink.result();
}
