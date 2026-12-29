import { originOf, repoAllowed, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import { ApiClient, Sink, basicAuth, before, optional, type CollectContext, type CollectResult } from './common';
import type { Fetch } from './http';

export interface AzureOptions { host: string; organization: string; token: string; insecure?: boolean; fetch?: Fetch; sleep?: (ms: number) => Promise<void> }

const V = 'api-version=7.1';
interface AzProject { id: string; name: string; visibility?: string; state?: string }
interface AzRepo { id: string; name: string; isDisabled?: boolean; isFork?: boolean }
interface AzIdentity { displayName?: string; uniqueName?: string }
interface AzCommit { commitId: string; author: { name: string; email: string; date: string }; committer?: { date: string }; comment: string; changeCounts?: { Add?: number; Edit?: number; Delete?: number } }
interface AzPull { pullRequestId: number; status: 'active' | 'abandoned' | 'completed' | 'notSet'; createdBy: AzIdentity; creationDate: string; closedDate?: string; reviewers?: (AzIdentity & { vote: number; isContainer?: boolean })[] }
interface AzBuild { status: string; result?: string; queueTime: string; finishTime?: string; startTime?: string; sourceVersion?: string; sourceBranch?: string; requestedFor?: AzIdentity }

/** Cliente de Azure DevOps Services (dev.azure.com/{organización}) y de Azure DevOps Server (https://{host}/{colección}). */
export class AzureDevOps {
  readonly api: ApiClient;
  constructor(o: AzureOptions) {
    this.api = new ApiClient({ base: `${originOf(o.host, o.insecure)}/${o.organization.split('/').map(encodeURIComponent).join("/")}`, headers: { Authorization: basicAuth('', o.token), Accept: 'application/json' }, fetch: o.fetch, sleep: o.sleep });
  }
  /** Lista con testigo de continuación en la cabecera `x-ms-continuationtoken`. */
  async tokenPages<T>(path: string, max = 20): Promise<T[]> {
    const out: T[] = [];
    let token: string | null = null;
    for (let i = 0; i < max; i++) {
      const sep = path.includes('?') ? '&' : '?';
      const res = await this.api.fetch(`${path}${sep}${V}${token ? `&continuationToken=${encodeURIComponent(token)}` : ''}`);
      const body = (await res.json()) as { value?: T[] };
      out.push(...(body.value ?? []));
      token = res.headers.get('x-ms-continuationtoken');
      if (!token) break;
    }
    return out;
  }
  /** Lista por `$top` y `$skip`. */
  async skipPages<T>(path: string, max: number, size: number, done?: (page: T[]) => boolean): Promise<T[]> {
    const out: T[] = [];
    for (let i = 0; i < max; i++) {
      const sep = path.includes('?') ? '&' : '?';
      const body = await this.api.json<{ value?: T[] }>(`${path}${sep}${V}`.replace('{top}', String(size)).replace('{skip}', String(i * size)));
      const items = body.value ?? [];
      out.push(...items);
      if (items.length < size || done?.(items)) break;
    }
    return out;
  }
}

/** Entre dos nombres de usuario de Azure, el que sirve de inicio de sesión: el nombre principal, en minúsculas. */
const azLogin = (i?: AzIdentity | null): string | undefined => i?.uniqueName?.trim().toLowerCase() || undefined;
const isMergeComment = (m: string): boolean => /^(Merged PR \d+|Merge (branch|pull request|remote-tracking))/i.test(m);

export async function collectAzure(src: SourceOf<'azure-devops'>, ctx: CollectContext): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token) throw new Error(`Falta la variable ${src.token_env} con un token de acceso personal (PAT) de Azure DevOps.`);
  return collectAzureWith(new AzureDevOps({ host: src.host, organization: src.organization, token, insecure: src.insecure, fetch: ctx.fetch, sleep: ctx.sleep }), src.host, src.projects, src.repos, ctx);
}

export async function collectAzureWith(az: AzureDevOps, host: string, wanted: string[], filter: RepoFilter, ctx: CollectContext): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink('azure-devops', host, false);
  let projects = await az.tokenPages<AzProject>('/_apis/projects?$top=100');
  if (wanted.length) {
    const names = new Set(wanted.map((w) => w.toLowerCase()));
    projects = projects.filter((p) => names.has(p.name.toLowerCase()));
    for (const w of wanted) if (!projects.some((p) => p.name.toLowerCase() === w.toLowerCase())) say(`aviso: el proyecto «${w}» no existe o el token no lo ve`);
  }
  projects = projects.filter((p) => ctx.visibility === 'all' || p.visibility === 'public');
  for (const project of projects) {
    const pj = `/${encodeURIComponent(project.name)}`;
    const repos = (await az.tokenPages<AzRepo>(`${pj}/_apis/git/repositories`))
      .filter((r) => repoAllowed(filter, r.name, { archived: !!r.isDisabled, fork: !!r.isFork }))
      .slice(0, ctx.maxRepos ?? 1000);
    say(`Azure DevOps ${project.name}: ${repos.length} repositorios`);
    for (const repo of repos) {
      const rp = `${pj}/_apis/git/repositories/${encodeURIComponent(repo.id)}`;
      const from = ctx.since ? `&searchCriteria.fromDate=${encodeURIComponent(ctx.since)}` : '';
      let commits: AzCommit[] = [];
      try { commits = await az.skipPages<AzCommit>(`${rp}/commits?searchCriteria.$top={top}&searchCriteria.$skip={skip}${from}`, 400, 100); } catch (e) {
        if (![401, 403, 404, 409].includes((e as { status?: number }).status ?? 0)) throw e;
      }
      const owner = new Map<string, string>();
      let n = 0;
      for (const c of commits) {
        const date = c.committer?.date ?? c.author.date;
        if (before(date, ctx.since)) continue;
        const email = c.author.email?.toLowerCase() ?? '';
        const login = ctx.aliases?.get(email) ?? ctx.aliases?.get(c.author.name.toLowerCase()) ?? (email || undefined);
        if (!login) { sink.miss(c.author.name); continue; }
        sink.name(login, c.author.name);
        owner.set(c.commitId, login);
        const cc = c.changeCounts ?? {};
        sink.get(login).commits.push({ repo: repo.name, sha: c.commitId, date, additions: 0, deletions: 0, files: (cc.Add ?? 0) + (cc.Edit ?? 0) + (cc.Delete ?? 0), message: c.comment, merge: isMergeComment(c.comment) });
        n++;
      }
      const pulls = await optional(az.skipPages<AzPull>(`${rp}/pullrequests?searchCriteria.status=all&$top={top}&$skip={skip}`, 60, 100, (pg) => before(pg[pg.length - 1]?.creationDate, ctx.since)), [] as AzPull[]);
      for (const p of pulls) {
        const author = azLogin(p.createdBy);
        if (!author || before(p.creationDate, ctx.since)) continue;
        sink.name(author, p.createdBy.displayName);
        const revs = (p.reviewers ?? []).filter((r) => !r.isContainer && r.vote !== 0 && azLogin(r) && azLogin(r) !== author);
        const closed = p.status !== 'active';
        sink.get(author).pulls.push({
          repo: repo.name, number: p.pullRequestId, createdAt: p.creationDate, mergedAt: p.status === 'completed' ? p.closedDate ?? null : null, closedAt: closed ? p.closedDate ?? null : null,
          state: p.status === 'completed' ? 'merged' : closed ? 'closed' : 'open', additions: 0, deletions: 0, reviewers: [...new Set(revs.map((r) => azLogin(r) as string))], firstReviewAt: null,
        });
        for (const r of revs) { sink.name(azLogin(r) as string, r.displayName); sink.get(azLogin(r) as string).reviews.push({ repo: repo.name, pr: p.pullRequestId, date: p.closedDate ?? p.creationDate, state: r.vote >= 5 ? 'APPROVED' : r.vote <= -5 ? 'CHANGES_REQUESTED' : 'COMMENTED', author }); }
      }
      const min = ctx.since ? `&minTime=${encodeURIComponent(ctx.since)}` : '';
      const builds = (await optional(az.tokenPages<AzBuild>(`${pj}/_apis/build/builds?repositoryId=${encodeURIComponent(repo.id)}&repositoryType=TfsGit&queryOrder=queueTimeAscending&$top=100${min}`, 10), [] as AzBuild[]))
        .filter((b) => b.status === 'completed' && !before(b.queueTime, ctx.since));
      const lastByRef = new Map<string, string>();
      for (const b of builds) {
        const who = (b.sourceVersion && owner.get(b.sourceVersion)) || azLogin(b.requestedFor);
        const status = b.result === 'succeeded' ? 'success' : b.result === 'failed' ? 'failed' : 'other';
        const ref = b.sourceBranch ?? '';
        const dur = b.startTime && b.finishTime ? Math.max(0, (Date.parse(b.finishTime) - Date.parse(b.startTime)) / 1000) : undefined;
        if (who) sink.get(who).pipelines.push({ repo: repo.name, date: b.queueTime, status, durationSec: dur, fixed: status === 'success' && lastByRef.get(ref) === 'failed' });
        if (status !== 'other') lastByRef.set(ref, status);
      }
      say(`  ${project.name}/${repo.name}: ${n} commits, ${pulls.length} PR`);
    }
  }
  return sink.result();
}
