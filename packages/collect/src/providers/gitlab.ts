import {
  HOSTNAME,
  emptyEvents,
  isBotAccount,
  repoAllowed,
  type PersonEvents,
  type WrappedConfig,
} from '@git-wrapped/core';
import {
  CONCURRENCY,
  MAX_REPOS,
  assertReadable,
  attempt,
  capRepos,
  limitNotice,
  mapLimit,
  upstreamFirst,
  unique,
} from '../shared/common';
import type { Step, Warn } from '../shared/common.types';
import { request, waiting, type Fetch } from '../shared/http';
import type { RequestOptions } from '../shared/http.types';
import { mergeEvents } from '../shared/merge';

export interface GitLabOptions extends RequestOptions {
  host: string;
  token: string;
  fetch?: Fetch;
}
type Progress = (msg: string) => void;
/** Called when a page limit leaves data unread. */
type OnLimit = () => void;

interface Project {
  id: number;
  path_with_namespace: string;
  path: string;
  visibility: string;
  archived: boolean;
  forked_from_project?: unknown;
  empty_repo?: boolean;
}
interface GlCommit {
  id: string;
  created_at: string;
  committed_date: string;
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
interface Mr {
  iid: number;
  created_at: string;
  merged_at: string | null;
  closed_at: string | null;
  state: string;
  author: { username: string };
  reviewers?: { username: string }[];
}
interface Note {
  body: string;
  system: boolean;
  created_at: string;
  author?: { username: string; bot?: boolean };
}
interface Issue {
  iid: number;
  created_at: string;
  closed_at: string | null;
  author: { username: string };
}
interface Pipe {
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

export type Attribution = { login: string } | { login: null; ambiguous?: string[] };

/**
 * Assigns the author of a commit (name and e-mail) to a user, only with unambiguous data and in this order: configured e-mail
 * alias, `noreply` address of the instance itself, e-mail of a member, configured name alias and, last,
 * the name or user of a single member. Never by the local part of another e-mail.
 */
export function gitlabResolver(
  host: string,
  members: GitLabMember[],
  aliases?: Map<string, string>,
): (name: string, email: string) => Attribution {
  const domain = host.split(':')[0]!.toLowerCase();
  const byEmail = new Map<string, Set<string>>();
  const byName = new Map<string, Set<string>>();
  const put = (map: Map<string, Set<string>>, key: string | undefined, login: string) => {
    const k = key?.trim().toLowerCase();
    if (k) map.set(k, (map.get(k) ?? new Set()).add(login));
  };
  for (const m of members) {
    put(byEmail, m.email, m.username);
    put(byEmail, m.public_email, m.username);
    put(byName, m.name, m.username);
    put(byName, m.username, m.username);
  }
  const only = (s: Set<string> | undefined): string | null => (s?.size === 1 ? [...s][0]! : null);
  return (name, email) => {
    const mail = email.trim().toLowerCase();
    const at = mail.lastIndexOf('@');
    const noreply = mail.slice(at + 1) === `users.noreply.${domain}` ? mail.slice(0, at).replace(/^\d+-/, '') : '';
    const login =
      aliases?.get(mail) ?? (noreply || null) ?? only(byEmail.get(mail)) ?? aliases?.get(name.trim().toLowerCase());
    if (login) return { login };
    const named = byName.get(name.trim().toLowerCase());
    const one = only(named);
    if (one) return { login: one };
    return named ? { login: null, ambiguous: [...named].sort() } : { login: null };
  };
}

/** A review: who, when and with what result. */
interface Review {
  who: string;
  date: string;
  state: string;
}

/** The notes with which a person reviews an MR: approvals, change requests and comments. */
function reviewsFromNotes(notes: Note[], mr: Mr): Review[] {
  const byDay = new Map<string, Review>();
  const rank = { COMMENTED: 0, CHANGES_REQUESTED: 1, APPROVED: 2 } as Record<string, number>;
  for (const n of [...notes].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))) {
    const who = n.author?.username;
    if (!who || who === mr.author.username || n.author?.bot || isBotAccount('gitlab', who)) continue;
    const state = !n.system
      ? 'COMMENTED'
      : n.body === 'approved this merge request'
        ? 'APPROVED'
        : n.body === 'requested changes'
          ? 'CHANGES_REQUESTED'
          : null;
    if (!state) continue;
    const date = new Date(n.created_at).toISOString();
    // Several comments on the same change on the same day are one review.
    const key = `${who} ${date.slice(0, 10)}`;
    const prev = byDay.get(key);
    if (!prev) byDay.set(key, { who, date, state });
    else if (rank[state]! > rank[prev.state]!) prev.state = state;
  }
  return [...byDay.values()];
}

interface ProjectRead {
  denied: boolean;
  people: Map<string, PersonEvents>;
  unmatched: Map<string, number>;
  ambiguous: Map<string, string[]>;
}

async function readProject(
  gl: GitLab,
  source: string,
  pr: Project,
  resolve: ReturnType<typeof gitlabResolver>,
  opts: { since?: string; warn?: Warn; onProgress?: Progress },
): Promise<ProjectRead> {
  const say = opts.onProgress ?? (() => {});
  const at = (step: string): Step => ({ source, repo: pr.path_with_namespace, step, warn: opts.warn });
  const out: ProjectRead = { denied: false, people: new Map(), unmatched: new Map(), ambiguous: new Map() };
  const get = (u: string) => {
    let p = out.people.get(u);
    if (!p) {
      p = emptyEvents();
      p.langsEstimated = true;
      out.people.set(u, p);
    }
    return p;
  };

  const since = opts.since ? `&since=${encodeURIComponent(opts.since)}` : '';
  const commits = pr.empty_repo
    ? []
    : await attempt(
        at('commits'),
        () =>
          gl.pages<GlCommit>(
            `/projects/${pr.id}/repository/commits?with_stats=true${since}`,
            1000,
            limitNotice(at('commits'), '100,000 commits'),
          ),
        [] as GlCommit[],
        [403, 404, 409],
        () => {
          out.denied = true;
        },
      );
  if (pr.empty_repo)
    opts.warn?.({ source, repo: pr.path_with_namespace, step: 'commits', reason: 'empty repository', harmless: true });
  const shaOwner = new Map<string, string>();
  for (const c of commits) {
    const who = resolve(c.author_name, c.author_email);
    if (who.login === null) {
      const key = `${c.author_name} <${c.author_email}>`;
      out.unmatched.set(key, (out.unmatched.get(key) ?? 0) + 1);
      if (who.ambiguous) out.ambiguous.set(c.author_name, who.ambiguous);
      continue;
    }
    shaOwner.set(c.id, who.login);
    get(who.login).commits.push({
      repo: pr.path,
      sha: c.id,
      date: c.committed_date,
      additions: c.stats?.additions ?? 0,
      deletions: c.stats?.deletions ?? 0,
      files: 0,
      message: c.message,
      merge: c.parent_ids.length > 1,
    });
  }

  // By update date: an old MR reviewed or merged in the period counts too.
  const updated = opts.since ? `&updated_after=${encodeURIComponent(opts.since)}` : '';
  const byUpdate = '&order_by=updated_at&sort=desc';
  const mrsRead = await attempt(
    at('merge requests'),
    () =>
      gl.pages<Mr>(
        `/projects/${pr.id}/merge_requests?state=all&scope=all${updated}${byUpdate}`,
        500,
        limitNotice(at('merge requests'), '50,000 merge requests'),
      ),
    [] as Mr[],
  );
  const mrs = unique(mrsRead, (m) => m.iid);
  for (const m of mrs) {
    const notes = await attempt(
      {
        ...at('reviews'),
        warn: (n) =>
          opts.warn?.({
            ...n,
            reason: `${n.reason}: the assigned reviewers are counted, with the creation date of the merge request`,
          }),
      },
      () =>
        gl.pages<Note>(
          `/projects/${pr.id}/merge_requests/${m.iid}/notes?sort=asc&order_by=created_at`,
          50,
          limitNotice(at('reviews'), '5,000 notes in a merge request'),
        ),
      null,
    );
    const reviews: Review[] = notes
      ? reviewsFromNotes(notes, m)
      : (m.reviewers ?? [])
          .filter((r) => r.username !== m.author.username)
          .map((r) => ({ who: r.username, date: m.created_at, state: 'REVIEWER' }));
    const reviewers = [...new Set(reviews.map((r) => r.who))];
    get(m.author.username).pulls.push({
      repo: pr.path,
      number: m.iid,
      createdAt: m.created_at,
      mergedAt: m.merged_at,
      closedAt: m.closed_at,
      state: m.merged_at ? 'merged' : m.state === 'opened' ? 'open' : 'closed',
      additions: 0,
      deletions: 0,
      reviewers,
      firstReviewAt: notes ? (reviews[0]?.date ?? null) : null,
    });
    for (const r of reviews)
      get(r.who).reviews.push({ repo: pr.path, pr: m.iid, date: r.date, state: r.state, author: m.author.username });
  }

  const issuesRead = await attempt(
    at('issues'),
    () =>
      gl.pages<Issue>(
        `/projects/${pr.id}/issues?scope=all${updated}${byUpdate}`,
        500,
        limitNotice(at('issues'), '50,000 issues'),
      ),
    [] as Issue[],
  );
  const issues = unique(issuesRead, (i) => i.iid);
  for (const i of issues)
    get(i.author.username).issues.push({
      repo: pr.path,
      number: i.iid,
      createdAt: i.created_at,
      closedAt: i.closed_at,
    });

  // Newest to oldest, so that a limit leaves out the oldest; they are sorted afterwards.
  const pipes = (
    await attempt(
      at('pipelines'),
      () =>
        gl.pages<Pipe>(
          `/projects/${pr.id}/pipelines?order_by=id&sort=desc${updated}`,
          200,
          limitNotice(at('pipelines'), '20,000 pipelines'),
        ),
      [] as Pipe[],
    )
  ).sort((a, b) => a.id - b.id);
  const lastByRef = new Map<string, string>();
  for (const p of unique(pipes, (x) => x.id)) {
    const owner = shaOwner.get(p.sha);
    const status = p.status === 'success' ? 'success' : p.status === 'failed' ? 'failed' : 'other';
    if (owner)
      get(owner).pipelines.push({
        repo: pr.path,
        date: p.created_at,
        status,
        durationSec: p.duration,
        fixed: status === 'success' && lastByRef.get(p.ref) === 'failed',
      });
    if (status !== 'other') lastByRef.set(p.ref, status);
  }
  say(`  ${pr.path_with_namespace}: ${commits.length} commits, ${mrs.length} MR`);
  return out;
}

/**
 * Collects GitLab groups. Commits carry no user, only name and e-mail, so they are
 * assigned with the configured aliases and the members of the projects (see `gitlabResolver`).
 */
export async function collectGitLabGroups(
  gl: GitLab,
  src: Extract<WrappedConfig['sources'][number], { type: 'gitlab' }>,
  opts: {
    visibility: 'public' | 'all';
    since?: string;
    aliases?: Map<string, string>;
    onProgress?: Progress;
    maxProjects?: number;
    warn?: Warn;
  },
): Promise<{ people: Map<string, PersonEvents>; unmatched: Map<string, number> }> {
  const say = opts.onProgress ?? (() => {});
  const source = `GitLab ${src.host}`;
  const at: Step = { source, step: 'repositories', warn: opts.warn };
  const found = new Map<number, Project>();
  for (const group of src.groups) {
    const list = await attempt({ ...at, repo: group }, () =>
      gl.groupProjects(group, src.repos.archived, limitNotice(at, '50,000 projects')),
    );
    for (const p of list) found.set(p.id, p);
  }
  const allowed = [...found.values()].filter(
    (p) =>
      (opts.visibility === 'all' || p.visibility === 'public') &&
      repoAllowed(src.repos, p.path, { archived: p.archived, fork: !!p.forked_from_project }),
  );
  const projects = capRepos(
    upstreamFirst(
      allowed,
      (p) => !!p.forked_from_project,
      (p) => p.path_with_namespace,
    ),
    opts.maxProjects ?? MAX_REPOS,
    (p) => p.path_with_namespace,
    at,
  );
  say(`${source}/${src.groups.join(', ')}: ${projects.length} projects`);
  // The members of all projects at once: a name shared by two accounts is ambiguous in the whole source.
  const members = (
    await mapLimit(projects, CONCURRENCY, (p) => {
      const step: Step = { source, repo: p.path_with_namespace, step: 'members', warn: opts.warn };
      return attempt(
        step,
        () => gl.pages<GitLabMember>(`/projects/${p.id}/members/all`, 500, limitNotice(step, '50,000 members')),
        [] as GitLabMember[],
      );
    })
  ).flat();
  const resolve = gitlabResolver(src.host, members, opts.aliases);
  const read = await mapLimit(projects, CONCURRENCY, (p) => readProject(gl, source, p, resolve, opts));
  assertReadable(source, read.filter((r) => r.denied).length, projects.length);
  const people = new Map<string, PersonEvents>();
  const unmatched = new Map<string, number>();
  const ambiguous = new Map<string, string[]>();
  for (const r of read) {
    for (const [k, v] of r.people) people.set(k, mergeEvents(people.get(k) ?? emptyEvents(), v));
    for (const [k, n] of r.unmatched) unmatched.set(k, (unmatched.get(k) ?? 0) + n);
    for (const [k, v] of r.ambiguous) ambiguous.set(k, v);
  }
  for (const [name, logins] of [...ambiguous].sort()) {
    opts.warn?.({
      source,
      step: 'authors',
      reason: `the name “${name}” belongs to several accounts (${logins.join(', ')}) and its commits stay unassigned: add the e-mail address in “aliases”`,
      harmless: true,
    });
  }
  return { people, unmatched };
}
