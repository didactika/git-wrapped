/*
 * The commits outside the default branch: which branches are read and how the same work is never counted twice.
 */
import { CollectError, attempt, limitNotice } from './common';
import type { Step } from './common.types';
import { HttpError } from './http';
import type { BranchTip, MergedHead, Work } from './branches.types';

/** Branches written by machines or holding generated output: their commits are nobody's work. `*` matches anything. */
export const GENERATED_BRANCHES = ['dependabot/*', 'renovate/*', 'gh-pages', 'gl-pages'];

/** Most branches read per repository besides the default one. */
export const MAX_BRANCHES = 300;

export const isGeneratedBranch = (name: string): boolean =>
  GENERATED_BRANCHES.some((p) => (p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : name === p));

/**
 * The branches worth reading, those with the newest commit first: not the default one, not generated ones and none whose
 * newest commit is older than `since`.
 */
export function pickBranches(tips: BranchTip[], defaultName: string, since: string | undefined, at: Step): BranchTip[] {
  const from = since ? Date.parse(since) : 0;
  const found = tips
    .filter((b) => b.name !== defaultName && !isGeneratedBranch(b.name) && !(Date.parse(b.date) < from))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || (a.name < b.name ? -1 : 1));
  if (found.length > MAX_BRANCHES) limitNotice(at, `${MAX_BRANCHES} branches`)();
  return found.slice(0, MAX_BRANCHES);
}

/** The same author, authored at the same second with the same message: a cherry-picked or rebased copy. */
export function workKey(author: string, authored: string | undefined, message: string): string | null {
  const at = authored ? Date.parse(authored) : NaN;
  if (Number.isNaN(at)) return null;
  const text = message.replace(/\n\(cherry picked from commit [0-9a-f]+\)/g, '').trim();
  return `${author.toLowerCase()}\0${Math.floor(at / 1000)}\0${text}`;
}

/**
 * Keeps what was already counted in a repository, starting with the default branch, which always wins. `add` returns the
 * commits of another branch that are new work.
 */
export function branchCounter<C>(base: C[], work: (c: C) => Work, merged: MergedHead[]) {
  const shas = new Set<string>();
  const copies = new Set<string>();
  const count = (w: Work): void => {
    shas.add(w.sha);
    const key = workKey(w.author, w.authored, w.message);
    if (key) copies.add(key);
  };
  for (const c of base) count(work(c));
  return {
    /** True if the tip is already counted or merged: the branch has nothing to add. */
    known: (b: BranchTip): boolean =>
      shas.has(b.sha) || merged.some((h) => h.sha === b.sha && (h.intoDefault || h.branch === b.name)),
    add(branch: string, commits: C[]): C[] {
      const list = commits.map((c) => ({ c, w: work(c) }));
      const byId = new Map(list.map((x) => [x.w.sha, x.w]));
      // Everything behind a merged head: of this branch, or of any branch merged into the default one.
      const delivered = new Set<string>();
      const pending = merged.filter((h) => h.intoDefault || h.branch === branch).map((h) => h.sha);
      while (pending.length) {
        const sha = pending.pop() as string;
        const found = byId.get(sha);
        if (!found || delivered.has(sha)) continue;
        delivered.add(sha);
        pending.push(...found.parents);
      }
      const fresh: C[] = [];
      for (const { c, w } of list) {
        if (delivered.has(w.sha) || shas.has(w.sha)) continue;
        const key = workKey(w.author, w.authored, w.message);
        if (key && copies.has(key)) continue;
        count(w);
        fresh.push(c);
      }
      return fresh;
    },
  };
}

/**
 * Reads something of another branch. A failure only leaves a notice, without the name of the branch: the repository is
 * never lost for it. A rate limit still stops the collection, as everything after it would fail too.
 */
export async function ofBranch<T>(at: Step, run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (e) {
    const http = e instanceof HttpError ? e : null;
    if (http?.limited || e instanceof CollectError) return attempt(at, () => Promise.reject(e));
    at.warn?.({
      source: at.source,
      ...(at.repo ? { repo: at.repo } : {}),
      step: at.step,
      reason: `could not be read${http ? ` (HTTP ${http.status})` : ''}: it is left out`,
    });
    return null;
  }
}
