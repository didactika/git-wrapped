import { originOf, repoAllowed, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import { ApiClient, basicAuth } from '../shared/api-client';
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
} from '../shared/common';
import type { CollectContext, CollectResult, Step } from '../shared/common.types';
import { type Fetch, waiting } from '../shared/http';
import type { RequestOptions } from '../shared/http.types';

export interface AzureOptions extends RequestOptions {
  host: string;
  organization: string;
  token: string;
  insecure?: boolean;
  fetch?: Fetch;
}

const V = 'api-version=7.1';
interface AzProject {
  id: string;
  name: string;
  visibility?: string;
  state?: string;
}
interface AzRepo {
  id: string;
  name: string;
  isDisabled?: boolean;
  isFork?: boolean;
}
interface AzIdentity {
  displayName?: string;
  uniqueName?: string;
}
interface AzCommit {
  commitId: string;
  author: { name: string; email: string; date: string };
  committer?: { date: string };
  comment: string;
  changeCounts?: { Add?: number; Edit?: number; Delete?: number };
}
interface AzPull {
  pullRequestId: number;
  status: 'active' | 'abandoned' | 'completed' | 'notSet';
  createdBy: AzIdentity;
  creationDate: string;
  closedDate?: string;
  reviewers?: (AzIdentity & { vote: number; isContainer?: boolean })[];
}
interface AzBuild {
  id?: number;
  status: string;
  result?: string;
  queueTime: string;
  finishTime?: string;
  startTime?: string;
  sourceVersion?: string;
  sourceBranch?: string;
  requestedFor?: AzIdentity;
}

/** Client of Azure DevOps Services (dev.azure.com/{organization}) and Azure DevOps Server (https://{host}/{collection}). */
export class AzureDevOps {
  readonly api: ApiClient;
  constructor(o: AzureOptions) {
    this.api = new ApiClient({
      base: `${originOf(o.host, o.insecure)}/${o.organization.split('/').map(encodeURIComponent).join('/')}`,
      headers: { Authorization: basicAuth('', o.token), Accept: 'application/json' },
      fetch: o.fetch,
      ...waiting(o),
    });
  }
  /** List with a continuation token in the `x-ms-continuationtoken` header. */
  async tokenPages<T>(path: string, max = 100, onLimit?: () => void): Promise<T[]> {
    const out: T[] = [];
    let token: string | null = null;
    for (let i = 0; i < max; i++) {
      const sep = path.includes('?') ? '&' : '?';
      const res = await this.api.fetch(
        `${path}${sep}${V}${token ? `&continuationToken=${encodeURIComponent(token)}` : ''}`,
      );
      const body = (await res.json()) as { value?: T[] };
      out.push(...(body.value ?? []));
      token = res.headers.get('x-ms-continuationtoken');
      if (!token) return out;
    }
    onLimit?.();
    return out;
  }
  /** List by `$top` and `$skip`. */
  async skipPages<T>(path: string, max: number, size: number, onLimit?: () => void): Promise<T[]> {
    const out: T[] = [];
    for (let i = 0; i < max; i++) {
      const sep = path.includes('?') ? '&' : '?';
      const body = await this.api.json<{ value?: T[] }>(
        `${path}${sep}${V}`.replace('{top}', String(size)).replace('{skip}', String(i * size)),
      );
      const items = body.value ?? [];
      out.push(...items);
      if (items.length < size) return out;
    }
    onLimit?.();
    return out;
  }
}

/** Of two Azure user names, the one used to sign in: the principal name, in lower case. */
const azLogin = (i?: AzIdentity | null): string | undefined => i?.uniqueName?.trim().toLowerCase() || undefined;
const isMergeComment = (m: string): boolean => /^(Merged PR \d+|Merge (branch|pull request|remote-tracking))/i.test(m);

export async function collectAzure(src: SourceOf<'azure-devops'>, ctx: CollectContext): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token)
    throw new Error(`The variable ${src.token_env} with an Azure DevOps personal access token (PAT) is missing.`);
  return collectAzureWith(
    new AzureDevOps({
      host: src.host,
      organization: src.organization,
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

export async function collectAzureWith(
  az: AzureDevOps,
  host: string,
  wanted: string[],
  filter: RepoFilter,
  ctx: CollectContext,
): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink('azure-devops', host, false);
  const top: Step = { source: `Azure DevOps ${host}`, step: 'projects', warn: ctx.warn };
  let projects = await attempt(top, () =>
    az.tokenPages<AzProject>('/_apis/projects?$top=100', 100, limitNotice(top, '10,000 projects')),
  );
  if (wanted.length) {
    const names = new Set(wanted.map((w) => w.toLowerCase()));
    projects = projects.filter((p) => names.has(p.name.toLowerCase()));
    for (const w of wanted)
      if (!projects.some((p) => p.name.toLowerCase() === w.toLowerCase()))
        say(`warning: the project “${w}” does not exist or the token cannot see it`);
  }
  projects = projects.filter((p) => ctx.visibility === 'all' || p.visibility === 'public');
  for (const project of projects) {
    const pj = `/${encodeURIComponent(project.name)}`;
    const source = `Azure DevOps ${project.name}`;
    const list: Step = { source, step: 'repositories', warn: ctx.warn };
    const allowed = (
      await attempt(list, () =>
        az.tokenPages<AzRepo>(`${pj}/_apis/git/repositories`, 100, limitNotice(list, '10,000 repositories')),
      )
    )
      // A disabled repository cannot be read at all, so it is left out whatever `archived` says.
      .filter((r) => !r.isDisabled && repoAllowed(filter, r.name, { fork: !!r.isFork }));
    const repos = capRepos(
      upstreamFirst(
        allowed,
        (r) => !!r.isFork,
        (r) => r.name,
      ),
      ctx.maxRepos ?? MAX_REPOS,
      (r) => r.name,
      list,
    );
    say(`${source}: ${repos.length} repositories`);
    const read = await mapLimit(repos, CONCURRENCY, async (repo) => {
      const part = sink.part();
      const rp = `${pj}/_apis/git/repositories/${encodeURIComponent(repo.id)}`;
      const from = ctx.since ? `&searchCriteria.fromDate=${encodeURIComponent(ctx.since)}` : '';
      const at = (step: string): Step => ({ source, repo: `${project.name}/${repo.name}`, step, warn: ctx.warn });
      // Azure DevOps answers 401 when the token lacks the scope of a resource.
      const optionalStatuses = [401, ...UNAVAILABLE];
      let denied = false;
      const commits = await attempt(
        at('commits'),
        () =>
          az.skipPages<AzCommit>(
            `${rp}/commits?searchCriteria.$top={top}&searchCriteria.$skip={skip}${from}`,
            1000,
            100,
            limitNotice(at('commits'), '100,000 commits'),
          ),
        [] as AzCommit[],
        [401, 403, 404, 409],
        () => {
          denied = true;
        },
      );
      const owner = new Map<string, string>();
      let n = 0;
      for (const c of commits) {
        const date = c.committer?.date ?? c.author.date;
        if (before(date, ctx.since)) continue;
        const email = c.author.email?.toLowerCase() ?? '';
        const login = ctx.aliases?.get(email) ?? ctx.aliases?.get(c.author.name.toLowerCase()) ?? (email || undefined);
        if (!login) {
          part.miss(c.author.name);
          continue;
        }
        part.name(login, c.author.name);
        owner.set(c.commitId, login);
        const cc = c.changeCounts ?? {};
        part.get(login).commits.push({
          repo: repo.name,
          sha: c.commitId,
          date,
          additions: 0,
          deletions: 0,
          files: (cc.Add ?? 0) + (cc.Edit ?? 0) + (cc.Delete ?? 0),
          message: c.comment,
          merge: isMergeComment(c.comment),
        });
        n++;
      }
      // The API only sorts by creation: all are read and those closed before `since` are discarded.
      const pullsRead = await attempt(
        at('pull requests'),
        () =>
          az.skipPages<AzPull>(
            `${rp}/pullrequests?searchCriteria.status=all&$top={top}&$skip={skip}`,
            200,
            100,
            limitNotice(at('pull requests'), '20,000 pull requests'),
          ),
        [] as AzPull[],
        optionalStatuses,
      );
      const pulls = unique(pullsRead, (p) => p.pullRequestId);
      for (const p of pulls) {
        const author = azLogin(p.createdBy);
        if (!author || (p.status !== 'active' && before(p.closedDate ?? p.creationDate, ctx.since))) continue;
        part.name(author, p.createdBy.displayName);
        const revs = (p.reviewers ?? []).filter(
          (r) => !r.isContainer && r.vote !== 0 && azLogin(r) && azLogin(r) !== author,
        );
        const closed = p.status !== 'active';
        part.get(author).pulls.push({
          repo: repo.name,
          number: p.pullRequestId,
          createdAt: p.creationDate,
          mergedAt: p.status === 'completed' ? (p.closedDate ?? null) : null,
          closedAt: closed ? (p.closedDate ?? null) : null,
          state: p.status === 'completed' ? 'merged' : closed ? 'closed' : 'open',
          additions: 0,
          deletions: 0,
          reviewers: [...new Set(revs.map((r) => azLogin(r) as string))],
          firstReviewAt: null,
        });
        for (const r of revs) {
          part.name(azLogin(r) as string, r.displayName);
          part.get(azLogin(r) as string).reviews.push({
            repo: repo.name,
            pr: p.pullRequestId,
            date: p.closedDate ?? p.creationDate,
            state: r.vote >= 5 ? 'APPROVED' : r.vote <= -5 ? 'CHANGES_REQUESTED' : 'COMMENTED',
            author,
          });
        }
      }
      const min = ctx.since ? `&minTime=${encodeURIComponent(ctx.since)}` : '';
      // Newest to oldest, so that a limit leaves out the oldest; they are sorted afterwards.
      const builds = (
        await attempt(
          at('pipelines'),
          () =>
            az.tokenPages<AzBuild>(
              `${pj}/_apis/build/builds?repositoryId=${encodeURIComponent(repo.id)}&repositoryType=TfsGit&queryOrder=queueTimeDescending&$top=100${min}`,
              200,
              limitNotice(at('pipelines'), '20,000 pipelines'),
            ),
          [] as AzBuild[],
          optionalStatuses,
        )
      )
        .filter((b) => b.status === 'completed' && !before(b.queueTime, ctx.since))
        .sort((a, b) => Date.parse(a.queueTime) - Date.parse(b.queueTime));
      const lastByRef = new Map<string, string>();
      for (const b of unique(builds, (x) => x.id)) {
        const who = (b.sourceVersion && owner.get(b.sourceVersion)) || azLogin(b.requestedFor);
        const status = b.result === 'succeeded' ? 'success' : b.result === 'failed' ? 'failed' : 'other';
        const ref = b.sourceBranch ?? '';
        const dur =
          b.startTime && b.finishTime
            ? Math.max(0, (Date.parse(b.finishTime) - Date.parse(b.startTime)) / 1000)
            : undefined;
        if (who)
          part.get(who).pipelines.push({
            repo: repo.name,
            date: b.queueTime,
            status,
            durationSec: dur,
            fixed: status === 'success' && lastByRef.get(ref) === 'failed',
          });
        if (status !== 'other') lastByRef.set(ref, status);
      }
      say(`  ${project.name}/${repo.name}: ${n} commits, ${pulls.length} PR`);
      return { part, denied };
    });
    assertReadable(source, read.filter((r) => r.denied).length, repos.length);
    for (const r of read) sink.absorb(r.part);
  }
  return sink.result();
}
