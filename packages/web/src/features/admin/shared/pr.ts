import { applyOps, type FileId, type Op } from './ops';
import type { PrResult } from './configpr.types';

const API = 'https://api.github.com';
const bytes = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const text = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const why = (s: number): PrResult => ({
  ok: false,
  reason:
    s === 401 ? 'unauthorized' : s === 403 ? 'forbidden' : s === 404 ? 'notfound' : s === 422 ? 'invalid' : 'other',
});
const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/');

interface Common {
  token: string;
  repository: string;
  title: string;
  body: string;
  branch: string;
  fetch?: typeof fetch;
}

/**
 * Writes `merge` of each file in a new branch and opens one pull request, with the administrator's own session. The files are read
 * again from the repository, so what was changed meanwhile is kept. Nothing is merged.
 *
 * A branch is only ever created, never reused: one with that name already there is left alone. When a later step fails, the branch this
 * call created is deleted, unless somebody else has added to it, so trying again starts clean.
 */
export async function openPr(
  o: Common & { paths: string[]; merge: (path: string, current: string | null) => string },
): Promise<PrResult> {
  if (!/^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(o.repository) || o.paths.some((p) => /\.\.|^\//.test(p)))
    return { ok: false, reason: 'notfound' };
  const f = o.fetch ?? fetch;
  const h = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${o.token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
  const api = `${API}/repos/${o.repository}`;
  /** The last commit this call put at the tip of its branch; null while it has no branch. */
  let tip: string | null = null;
  const discard = async (): Promise<void> => {
    if (!tip) return;
    try {
      const at = await f(`${api}/git/ref/heads/${encodeURIComponent(o.branch)}`, { headers: h });
      if (at.ok && ((await at.json()) as { object?: { sha?: string } }).object?.sha === tip)
        await f(`${api}/git/refs/heads/${encodeURIComponent(o.branch)}`, { method: 'DELETE', headers: h });
    } catch {
      /* the branch stays; the next try uses its own */
    }
  };
  const fail = async (r: PrResult): Promise<PrResult> => {
    await discard();
    return r;
  };
  const opened = (url: string): PrResult =>
    url.startsWith('https://github.com/') ? { ok: true, url } : { ok: false, reason: 'other' };
  try {
    const repo = await f(api, { headers: h });
    if (!repo.ok) return why(repo.status);
    const base = ((await repo.json()) as { default_branch: string }).default_branch;
    const ref = await f(`${api}/git/ref/heads/${encodeURIComponent(base)}`, { headers: h });
    if (!ref.ok) return why(ref.status);
    const sha = ((await ref.json()) as { object: { sha: string } }).object.sha;
    // Everything is computed before anything is written, so a file that cannot be merged leaves the repository untouched.
    const plan: { path: string; content: string; sha?: string }[] = [];
    for (const path of o.paths) {
      const got = await f(`${api}/contents/${enc(path)}?ref=${encodeURIComponent(base)}`, { headers: h });
      let current: string | null = null;
      let fileSha: string | undefined;
      if (got.ok) {
        const j = (await got.json()) as { content: string; sha: string };
        current = text(j.content);
        fileSha = j.sha;
      } else if (got.status !== 404) return why(got.status);
      let merged: string;
      try {
        merged = o.merge(path, current);
      } catch {
        return { ok: false, reason: 'invalid' };
      }
      if (merged !== current) plan.push({ path, content: merged, sha: fileSha });
    }
    if (!plan.length) return { ok: false, reason: 'nochange' };
    const mk = await f(`${api}/git/refs`, {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ ref: `refs/heads/${o.branch}`, sha }),
    });
    if (mk.status === 422) return { ok: false, reason: 'exists' };
    if (!mk.ok) return why(mk.status);
    tip = sha;
    for (const p of plan) {
      const put = await f(`${api}/contents/${enc(p.path)}`, {
        method: 'PUT',
        headers: h,
        body: JSON.stringify({
          message: o.title,
          content: bytes(p.content),
          branch: o.branch,
          ...(p.sha ? { sha: p.sha } : {}),
        }),
      });
      if (!put.ok) return fail(why(put.status));
      tip = ((await put.json().catch(() => ({}))) as { commit?: { sha?: string } }).commit?.sha ?? tip;
    }
    let pr: Response;
    try {
      pr = await f(`${api}/pulls`, {
        method: 'POST',
        headers: h,
        body: JSON.stringify({ title: o.title, head: o.branch, base, body: o.body }),
      });
    } catch {
      // The answer was lost: the pull request may exist, and deleting its branch would close it. Ask before touching anything.
      const list = await f(
        `${api}/pulls?state=open&head=${encodeURIComponent(`${o.repository.split('/')[0]}:${o.branch}`)}`,
        { headers: h },
      );
      if (!list.ok) return { ok: false, reason: 'network' };
      const found = ((await list.json()) as { html_url: string }[])[0];
      return found ? opened(found.html_url) : fail({ ok: false, reason: 'network' });
    }
    if (!pr.ok) return fail(why(pr.status));
    return opened(((await pr.json()) as { html_url: string }).html_url);
  } catch {
    return fail({ ok: false, reason: 'network' });
  }
}

/** One pull request with the draft applied to every file it touches: the configuration and, if there are rule changes, the rules file. */
export async function openChangesPr(
  o: Common & { files: { file: FileId; path: string }[]; ops: readonly Op[] },
): Promise<PrResult> {
  if (o.files.some((f) => /\.\.|^\//.test(f.path))) return { ok: false, reason: 'notfound' };
  const touched = o.files.filter(({ file }) => o.ops.some((x) => x.file === file));
  const fileAt = new Map(touched.map((x) => [x.path, x.file]));
  return openPr({
    ...o,
    paths: touched.map((x) => x.path),
    merge: (path, current) => applyOps(current, o.ops, fileAt.get(path) as FileId),
  });
}
