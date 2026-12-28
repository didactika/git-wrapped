import { HOSTNAME, emptyEvents, repoAllowed, type PersonEvents, type WrappedConfig } from '@git-wrapped/core';
import { request, type Fetch } from './http';

export interface GitLabOptions { host: string; token: string; fetch?: Fetch }
type Progress = (msg: string) => void;

interface Project { id: number; path_with_namespace: string; path: string; visibility: string; archived: boolean; forked_from_project?: unknown }
interface GlCommit { id: string; created_at: string; committed_date: string; message: string; author_name: string; author_email: string; parent_ids: string[]; stats?: { additions: number; deletions: number; total: number } }

export class GitLab {
  private f: Fetch;
  constructor(private o: GitLabOptions) {
    if (!HOSTNAME.test(o.host)) throw new Error(`El servidor de GitLab «${o.host}» no es un nombre de servidor válido (sin esquema ni ruta).`);
    this.f = o.fetch ?? fetch;
  }
  private url(path: string) { return `https://${this.o.host}/api/v4${path}`; }
  private headers() { return { 'PRIVATE-TOKEN': this.o.token, 'User-Agent': 'git-wrapped' }; }
  async get<T>(path: string): Promise<T> {
    const res = await request(this.f, this.url(path), { headers: this.headers() });
    return (await res.json()) as T;
  }
  async pages<T>(path: string, max = 50): Promise<T[]> {
    const out: T[] = [];
    let page: string | null = '1';
    for (let i = 0; i < max && page; i++) {
      const sep = path.includes('?') ? '&' : '?';
      const res = await request(this.f, this.url(`${path}${sep}per_page=100&page=${page}`), { headers: this.headers() });
      out.push(...((await res.json()) as T[]));
      page = res.headers.get('x-next-page') || null;
    }
    return out;
  }
  groupProjects(group: string): Promise<Project[]> {
    return this.pages<Project>(`/groups/${encodeURIComponent(group)}/projects?include_subgroups=true&archived=false&simple=true`);
  }
  async currentUser(): Promise<{ username: string; name: string }> { return this.get('/user'); }
}

/**
 * Recolecta grupos de GitLab. Los commits no llevan usuario, solo nombre y correo, así que se
 * atribuyen con la lista de miembros del proyecto y con los alias configurados.
 */
export async function collectGitLabGroups(
  gl: GitLab,
  src: Extract<WrappedConfig['sources'][number], { type: 'gitlab' }>,
  opts: { visibility: 'public' | 'all'; since?: string; aliases?: Map<string, string>; onProgress?: Progress; maxProjects?: number },
): Promise<{ people: Map<string, PersonEvents>; unmatched: Map<string, number> }> {
  const say = opts.onProgress ?? (() => {});
  const people = new Map<string, PersonEvents>();
  const unmatched = new Map<string, number>();
  const get = (u: string) => { let p = people.get(u); if (!p) { p = emptyEvents(); p.langsEstimated = true; people.set(u, p); } return p; };
  for (const group of src.groups) {
    const projects = (await gl.groupProjects(group))
      .filter((p) => (opts.visibility === 'all' || p.visibility === 'public') && repoAllowed(src.repos, p.path, { archived: p.archived, fork: !!p.forked_from_project }))
      .slice(0, opts.maxProjects ?? 1000);
    say(`GitLab ${src.host}/${group}: ${projects.length} proyectos`);
    for (const pr of projects) {
      const members = await gl.pages<{ username: string; name: string }>(`/projects/${pr.id}/members/all`).catch(() => []);
      const byName = new Map<string, string>();
      for (const m of members) { byName.set(m.name.toLowerCase(), m.username); byName.set(m.username.toLowerCase(), m.username); }
      const resolve = (name: string, email: string): string | null =>
        opts.aliases?.get(email.toLowerCase()) ?? opts.aliases?.get(name.toLowerCase()) ?? byName.get(name.toLowerCase()) ?? byName.get(email.split('@')[0]?.toLowerCase() ?? '') ?? null;

      const since = opts.since ? `&since=${encodeURIComponent(opts.since)}` : '';
      const commits = await gl.pages<GlCommit>(`/projects/${pr.id}/repository/commits?with_stats=true${since}`).catch(() => []);
      const shaOwner = new Map<string, string>();
      for (const c of commits) {
        const user = resolve(c.author_name, c.author_email);
        if (!user) { unmatched.set(`${c.author_name} <${c.author_email}>`, (unmatched.get(`${c.author_name} <${c.author_email}>`) ?? 0) + 1); continue; }
        shaOwner.set(c.id, user);
        get(user).commits.push({ repo: pr.path, sha: c.id, date: c.committed_date, additions: c.stats?.additions ?? 0, deletions: c.stats?.deletions ?? 0, files: 0, message: c.message, merge: c.parent_ids.length > 1 });
      }
      type Mr = { iid: number; created_at: string; merged_at: string | null; closed_at: string | null; state: string; author: { username: string }; reviewers?: { username: string }[] };
      const created = opts.since ? `&created_after=${encodeURIComponent(opts.since)}` : '';
      const mrs = await gl.pages<Mr>(`/projects/${pr.id}/merge_requests?state=all&scope=all${created}`).catch(() => []);
      for (const m of mrs) {
        const rv = (m.reviewers ?? []).map((r) => r.username).filter((u) => u !== m.author.username);
        get(m.author.username).pulls.push({ repo: pr.path, number: m.iid, createdAt: m.created_at, mergedAt: m.merged_at, closedAt: m.closed_at, state: m.merged_at ? 'merged' : m.state === 'opened' ? 'open' : 'closed', additions: 0, deletions: 0, reviewers: rv, firstReviewAt: null });
        for (const r of rv) get(r).reviews.push({ repo: pr.path, pr: m.iid, date: m.created_at, state: 'REVIEWER', author: m.author.username });
      }
      type Issue = { iid: number; created_at: string; closed_at: string | null; author: { username: string } };
      const issues = await gl.pages<Issue>(`/projects/${pr.id}/issues?scope=all${created}`).catch(() => []);
      for (const i of issues) get(i.author.username).issues.push({ repo: pr.path, number: i.iid, createdAt: i.created_at, closedAt: i.closed_at });
      type Pipe = { id: number; status: string; sha: string; ref: string; created_at: string; duration?: number };
      const upd = opts.since ? `&updated_after=${encodeURIComponent(opts.since)}` : '';
      const pipes = await gl.pages<Pipe>(`/projects/${pr.id}/pipelines?order_by=id&sort=asc${upd}`, 10).catch(() => []);
      const lastByRef = new Map<string, string>();
      for (const p of pipes) {
        const owner = shaOwner.get(p.sha);
        const status = p.status === 'success' ? 'success' : p.status === 'failed' ? 'failed' : 'other';
        if (owner) get(owner).pipelines.push({ repo: pr.path, date: p.created_at, status, durationSec: p.duration, fixed: status === 'success' && lastByRef.get(p.ref) === 'failed' });
        if (status !== 'other') lastByRef.set(p.ref, status);
      }
      say(`  ${pr.path_with_namespace}: ${commits.length} commits, ${mrs.length} MR`);
    }
  }
  return { people, unmatched };
}
