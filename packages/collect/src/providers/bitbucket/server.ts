import { repoAllowed, originOf, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import { ApiClient } from '../../shared/api-client';
import {
  CONCURRENCY,
  MAX_REPOS,
  Sink,
  UNAVAILABLE,
  assertReadable,
  attempt,
  before,
  capRepos,
  limitNotice,
  mapLimit,
  upstreamFirst,
  unique,
} from '../../shared/common';
import type { CollectContext, CollectResult, Step } from '../../shared/common.types';
import { type Fetch, waiting } from '../../shared/http';
import type { RequestOptions } from '../../shared/http.types';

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
        part.get(login).commits.push({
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
          part.get(svLogin(r.user) as string).reviews.push({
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
