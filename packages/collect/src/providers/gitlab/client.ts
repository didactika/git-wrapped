import { HOSTNAME } from '@git-wrapped/core';
import { request, waiting, type Fetch } from '../../shared/http';
import type { RequestOptions } from '../../shared/http.types';

type OnLimit = () => void;

export interface GitLabOptions extends RequestOptions {
  host: string;
  token: string;
  fetch?: Fetch;
}

export interface Project {
  id: number;
  path_with_namespace: string;
  path: string;
  visibility: string;
  archived: boolean;
  forked_from_project?: unknown;
  empty_repo?: boolean;
  default_branch?: string | null;
}
export interface GlBranch {
  name: string;
  merged: boolean;
  default: boolean;
  commit: { id: string; committed_date: string };
}
export interface GlCommit {
  id: string;
  created_at: string;
  committed_date: string;
  authored_date?: string;
  message: string;
  author_name: string;
  author_email: string;
  parent_ids: string[];
  stats?: { additions: number; deletions: number; total: number };
}
export interface GitLabMember {
  username: string;
  name: string;
  email?: string;
  public_email?: string;
}
export interface Mr {
  iid: number;
  created_at: string;
  merged_at: string | null;
  closed_at: string | null;
  state: string;
  author: { username: string };
  /** Head of the source branch and where it went, to know what a squash or a rebase already delivered. */
  sha?: string;
  source_branch?: string;
  target_branch?: string;
  source_project_id?: number;
  reviewers?: { username: string }[];
}
export interface Note {
  body: string;
  system: boolean;
  created_at: string;
  author?: { username: string; bot?: boolean };
}
export interface Issue {
  iid: number;
  created_at: string;
  closed_at: string | null;
  author: { username: string };
}
export interface Pipe {
  id: number;
  status: string;
  sha: string;
  ref: string;
  created_at: string;
  duration?: number;
}

export class GitLab {
  private f: Fetch;
  constructor(private o: GitLabOptions) {
    if (!HOSTNAME.test(o.host))
      throw new Error(`The GitLab server “${o.host}” is not a valid server name (without scheme or path).`);
    this.f = o.fetch ?? ((input, init) => fetch(input, init));
  }
  get host(): string {
    return this.o.host;
  }
  private url(path: string) {
    return `https://${this.o.host}/api/v4${path}`;
  }
  private headers() {
    return { 'PRIVATE-TOKEN': this.o.token, 'User-Agent': 'git-wrapped' };
  }
  private send(path: string) {
    return request(this.f, this.url(path), { headers: this.headers() }, 3, waiting(this.o));
  }
  async get<T>(path: string): Promise<T> {
    return (await (await this.send(path)).json()) as T;
  }
  async pages<T>(path: string, max = 500, onLimit?: OnLimit): Promise<T[]> {
    const out: T[] = [];
    let page: string | null = '1';
    for (let i = 0; i < max && page; i++) {
      const sep = path.includes('?') ? '&' : '?';
      const res: Response = await this.send(`${path}${sep}per_page=100&page=${page}`);
      out.push(...((await res.json()) as T[]));
      page = res.headers.get('x-next-page') || null;
    }
    if (page) onLimit?.();
    return out;
  }
  // Without `simple=true`: the reduced form says neither whether a project is a fork nor its visibility.
  groupProjects(group: string, archived = false, onLimit?: OnLimit): Promise<Project[]> {
    return this.pages<Project>(
      `/groups/${encodeURIComponent(group)}/projects?include_subgroups=true${archived ? '' : '&archived=false'}`,
      500,
      onLimit,
    );
  }
  async currentUser(): Promise<{ username: string; name: string }> {
    return this.get('/user');
  }
}
