import { originOf, repoAllowed, type RepoFilter, type SourceOf } from '@git-wrapped/core';
import { ApiClient, MAX_REPOS, Sink, attempt, basicAuth, before, capRepos, langsFromFiles, limitNotice, type CollectContext, type CollectResult, type Step, unique } from './common';
import { HttpError, type Fetch, waiting, type RequestOptions } from './http';

export interface GerritOptions extends RequestOptions { host: string; contextPath?: string; user: string; token: string; insecure?: boolean; fetch?: Fetch }

interface GAccount { _account_id?: number; name?: string; email?: string; username?: string }
interface GVote { value?: number; date?: string }
interface GChange {
  _number: number; project: string; status: 'NEW' | 'MERGED' | 'ABANDONED'; created: string; updated: string; submitted?: string; insertions?: number; deletions?: number;
  owner: GAccount; labels?: Record<string, { all?: (GAccount & GVote)[] }>; current_revision?: string; _more_changes?: boolean;
  revisions?: Record<string, { commit?: { parents?: unknown[]; author?: { name: string; email: string; date: string }; committer?: { date: string }; message?: string; subject?: string }; files?: Record<string, { lines_inserted?: number; lines_deleted?: number }> }>;
}
interface GProject { state?: string }

/** Cliente de la API REST de Gerrit. Las respuestas empiezan por `)]}'` para evitar su ejecución como script. */
export class Gerrit {
  readonly api: ApiClient;
  /** Misma API sin credenciales: sirve para saber si un proyecto lo puede leer cualquiera. */
  readonly anon: ApiClient;
  constructor(o: GerritOptions) {
    const root = `${originOf(o.host, o.insecure)}${o.contextPath ?? ''}`;
    this.api = new ApiClient({ base: `${root}/a`, headers: { Authorization: basicAuth(o.user, o.token), Accept: 'application/json' }, fetch: o.fetch, ...waiting(o) });
    this.anon = new ApiClient({ base: root, headers: { Accept: 'application/json' }, fetch: o.fetch, ...waiting(o) });
  }
  async get<T>(path: string, client: ApiClient = this.api): Promise<T> {
    const res = await client.fetch(path);
    const text = await res.text();
    try { return JSON.parse(text.replace(/^\)\]\}'\s*/, '')) as T; } catch { throw new Error('Respuesta no válida de Gerrit (no es JSON).'); }
  }
  async projects(onLimit?: () => void): Promise<(GProject & { name: string })[]> {
    const out: (GProject & { name: string })[] = [];
    for (let start = 0, i = 0; i < 100; i++) {
      const map = await this.get<Record<string, GProject>>(`/projects/?type=CODE&n=500&S=${start}`);
      const names = Object.keys(map);
      for (const n of names) out.push({ name: n, ...(map[n] as GProject) });
      if (names.length < 500) return out;
      start += names.length;
    }
    onLimit?.();
    return out;
  }
  async isPublic(project: string): Promise<boolean> {
    // Solo «no autorizado» o «no existe» significan que no es público; cualquier otro fallo detiene la recolección.
    try { await this.get(`/projects/${encodeURIComponent(project)}`, this.anon); return true; } catch (e) {
      if (e instanceof HttpError && !e.limited && [401, 403, 404].includes(e.status)) return false;
      throw e;
    }
  }
  async changes(project: string, since?: string, onLimit?: () => void): Promise<GChange[]> {
    const out: GChange[] = [];
    const q = `project:${project}${since ? ` after:${since.slice(0, 10)}` : ''}`;
    const opts = ['DETAILED_ACCOUNTS', 'DETAILED_LABELS', 'CURRENT_REVISION', 'CURRENT_COMMIT', 'CURRENT_FILES'].map((o) => `o=${o}`).join('&');
    for (let start = 0, i = 0; i < 500; i++) {
      const page = await this.get<GChange[]>(`/changes/?q=${encodeURIComponent(q)}&n=100&S=${start}&${opts}`);
      out.push(...page);
      if (!page.length || !page[page.length - 1]?._more_changes) return out;
      start += page.length;
    }
    onLimit?.();
    return out;
  }
}

/** Fecha de Gerrit (`2026-03-01 10:00:00.000000000`, UTC) a ISO 8601. */
export function when(d?: string): string | null {
  if (!d) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z?$/.exec(d.trim());
  const v = new Date(m ? `${m[1]}T${m[2]}.${(m[3] ?? '0').padEnd(3, '0').slice(0, 3)}Z` : d);
  return Number.isNaN(v.getTime()) ? null : v.toISOString();
}

/** Nombre de usuario de una cuenta de Gerrit: `username` o, si no lo tiene, el número de cuenta. El correo lo elige cada persona y no identifica. */
export const gerritLogin = (a?: GAccount | null): string | undefined =>
  a?.username?.toLowerCase() || (a?._account_id !== undefined ? String(a._account_id) : undefined);

export async function collectGerrit(src: SourceOf<'gerrit'>, ctx: CollectContext): Promise<CollectResult> {
  const user = ctx.env[src.user_env]; const token = ctx.env[src.token_env];
  if (!user) throw new Error(`Falta la variable ${src.user_env} con el nombre de usuario de Gerrit.`);
  if (!token) throw new Error(`Falta la variable ${src.token_env} con la contraseña HTTP de Gerrit.`);
  return collectGerritWith(new Gerrit({ host: src.host, contextPath: src.context_path, user, token, insecure: src.insecure, fetch: ctx.fetch, ...waiting(ctx) }), src.host, src.repos, ctx);
}

/**
 * Cada cambio es un «pull request»; los votos de Code-Review, las revisiones; y la revisión actual de cada cambio integrado, un commit
 * (con las líneas exactas por archivo).
 */
export async function collectGerritWith(g: Gerrit, host: string, filter: RepoFilter, ctx: CollectContext): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const sink = new Sink('gerrit', host, false);
  const source = `Gerrit ${host}`;
  const top: Step = { source, step: 'proyectos', warn: ctx.warn };
  const all = await attempt(top, () => g.projects(limitNotice(top, '50 000 proyectos')));
  let repos = capRepos(all.filter((p) => repoAllowed(filter, p.name, { archived: p.state === 'READ_ONLY' || p.state === 'HIDDEN' })), ctx.maxRepos ?? MAX_REPOS, (p) => p.name, top);
  if (ctx.visibility === 'public') {
    const keep: typeof repos = [];
    for (const p of repos) if (await g.isPublic(p.name)) keep.push(p);
    repos = keep;
  }
  say(`Gerrit ${host}: ${repos.length} proyectos`);
  for (const repo of repos) {
    const at: Step = { source, repo: repo.name, step: 'cambios', warn: ctx.warn };
    // `after:` de Gerrit filtra por la última actualización, así que incluye lo antiguo revisado o integrado después.
    const changesRead = await attempt(at, () => g.changes(repo.name, ctx.since, limitNotice(at, '50 000 cambios')), [] as GChange[]);
    const changes = unique(changesRead, (c) => c._number);
    let n = 0; let c = 0;
    for (const ch of changes) {
      if (before(when(ch.updated ?? ch.created), ctx.since)) continue;
      const owner = gerritLogin(ch.owner);
      if (!owner) continue;
      sink.name(owner, ch.owner.name);
      const votes = (ch.labels?.['Code-Review']?.all ?? []).filter((v) => (v.value ?? 0) !== 0 && gerritLogin(v) && gerritLogin(v) !== owner);
      const first = votes.map((v) => when(v.date)).filter((d): d is string => !!d).sort()[0] ?? null;
      const merged = ch.status === 'MERGED';
      sink.get(owner).pulls.push({
        repo: repo.name, number: ch._number, createdAt: when(ch.created) as string, mergedAt: merged ? when(ch.submitted ?? ch.updated) : null,
        closedAt: ch.status === 'NEW' ? null : when(ch.submitted ?? ch.updated), state: merged ? 'merged' : ch.status === 'NEW' ? 'open' : 'closed',
        additions: ch.insertions ?? 0, deletions: ch.deletions ?? 0, reviewers: [...new Set(votes.map((v) => gerritLogin(v) as string))], firstReviewAt: first,
      });
      for (const v of votes) {
        const who = gerritLogin(v) as string;
        sink.name(who, v.name);
        sink.get(who).reviews.push({ repo: repo.name, pr: ch._number, date: when(v.date ?? ch.updated) as string, state: (v.value ?? 0) > 0 ? 'APPROVED' : 'CHANGES_REQUESTED', author: owner });
      }
      n++;
      const rev = ch.current_revision ? ch.revisions?.[ch.current_revision] : undefined;
      if (merged && rev?.commit) {
        const files = Object.entries(rev.files ?? {}).filter(([p]) => p !== '/COMMIT_MSG' && p !== '/MERGE_LIST' && p !== '/PATCHSET_LEVEL');
        const per = files.map(([p, f]) => ({ path: p, additions: f.lines_inserted ?? 0 }));
        sink.get(owner).commits.push({
          repo: repo.name, sha: ch.current_revision as string, date: when(ch.submitted ?? rev.commit.committer?.date ?? ch.updated) as string,
          additions: per.reduce((t, f) => t + f.additions, 0), deletions: files.reduce((t, [, f]) => t + (f.lines_deleted ?? 0), 0), files: files.length,
          message: rev.commit.message ?? rev.commit.subject ?? '', langs: langsFromFiles(per), merge: (rev.commit.parents?.length ?? 0) > 1,
        });
        c++;
      }
    }
    say(`  ${repo.name}: ${c} commits, ${n} cambios`);
  }
  return sink.result();
}
