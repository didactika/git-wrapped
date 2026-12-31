import { emptyEvents, isBotAccount, repoAllowed, type PersonEvents, type WrappedConfig } from '@git-wrapped/core';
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
} from '../../shared/common';
import { branchCounter, ofBranch, pickBranches } from '../../shared/branches';
import type { MergedHead } from '../../shared/branches.types';
import type { Step, Warn } from '../../shared/common.types';
import { mergeEvents } from '../../shared/merge';
import {
  type Note,
  type Mr,
  GitLab,
  type Project,
  type GlCommit,
  type Issue,
  type Pipe,
  type GitLabMember,
  type GlBranch,
} from './client';
import { gitlabResolver } from './authors';

type Progress = (msg: string) => void;
/** Called when a page limit leaves data unread. */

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

/** The commits of the other branches that are not in the default one and are not work already counted. */
async function readBranches(
  gl: GitLab,
  pr: Project,
  at: Step,
  base: GlCommit[],
  mrs: Mr[],
  since: string | undefined,
): Promise<{ commits: GlCommit[]; branches: number }> {
  const out = { commits: [] as GlCommit[], branches: 0 };
  const main = pr.default_branch;
  if (pr.empty_repo || !main) return out;
  const listed = await ofBranch(at, () =>
    gl.pages<GlBranch>(`/projects/${pr.id}/repository/branches`, 100, limitNotice(at, '10,000 branches')),
  );
  if (!listed) return out;
  const tips = pickBranches(
    listed
      .filter((b) => !b.merged && !b.default)
      .map((b) => ({ name: b.name, sha: b.commit.id, date: b.commit.committed_date })),
    main,
    since,
    at,
  );
  if (!tips.length) return out;
  const merged: MergedHead[] = mrs
    .filter((m) => m.merged_at && m.sha)
    .map((m) => ({
      branch: m.source_project_id === pr.id ? (m.source_branch ?? null) : null,
      sha: m.sha as string,
      intoDefault: m.target_branch === main,
    }));
  const counter = branchCounter(
    base,
    (c) => ({
      sha: c.id,
      parents: c.parent_ids,
      author: c.author_email,
      authored: c.authored_date,
      message: c.message,
    }),
    merged,
  );
  const from = since ? `&since=${encodeURIComponent(since)}` : '';
  for (const tip of tips) {
    if (counter.known(tip)) continue;
    // A revision range, not `all=true`: that one also walks hidden refs and brings back rewritten commits.
    const range = encodeURIComponent(`${main}..${tip.name}`);
    const read = await ofBranch(at, () =>
      gl.pages<GlCommit>(
        `/projects/${pr.id}/repository/commits?ref_name=${range}&with_stats=true${from}`,
        100,
        limitNotice(at, '10,000 commits in a branch'),
      ),
    );
    const fresh = counter.add(tip.name, read ?? []);
    if (fresh.length) out.branches++;
    out.commits.push(...fresh);
  }
  return out;
}

async function readProject(
  gl: GitLab,
  source: string,
  pr: Project,
  resolve: ReturnType<typeof gitlabResolver>,
  opts: { since?: string; warn?: Warn; onProgress?: Progress; branches?: 'all' | 'default' },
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

  const other =
    opts.branches === 'default' || out.denied
      ? { commits: [], branches: 0 }
      : await readBranches(gl, pr, at('commits of other branches'), commits, mrs, opts.since);
  const all = [...commits, ...other.commits];

  const shaOwner = new Map<string, string>();
  for (const c of all) {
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
  const branched = other.commits.length ? ` (${other.commits.length} in ${other.branches} other branches)` : '';
  say(`  ${pr.path_with_namespace}: ${all.length} commits${branched}, ${mrs.length} MR`);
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
  const read = await mapLimit(projects, CONCURRENCY, (p) =>
    readProject(gl, source, p, resolve, { ...opts, branches: src.repos.branches }),
  );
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
