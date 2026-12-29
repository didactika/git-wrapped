import { applyOps, type FileId, type Op } from './ops';
import type { PrResult } from '../configpr';

const API = 'https://api.github.com';
const bytes = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const text = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const why = (s: number): PrResult => ({ ok: false, reason: s === 401 ? 'unauthorized' : s === 403 ? 'forbidden' : s === 404 ? 'notfound' : s === 422 ? 'invalid' : 'other' });
const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/');

/**
 * Opens one pull request with the draft applied to every file it touches (the configuration and, if there are rule changes, the rules file),
 * with the administrator's own session. The files are read again from the repository, so what was changed meanwhile is kept. Nothing is merged.
 */
export async function openChangesPr(o: { token: string; repository: string; files: { file: FileId; path: string }[]; ops: readonly Op[]; title: string; body: string; branch: string; fetch?: typeof fetch }): Promise<PrResult> {
  if (!/^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(o.repository) || o.files.some((f) => /\.\.|^\//.test(f.path))) return { ok: false, reason: 'notfound' };
  const f = o.fetch ?? fetch;
  const h = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${o.token}`, 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' };
  const api = `${API}/repos/${o.repository}`;
  try {
    const repo = await f(api, { headers: h }); if (!repo.ok) return why(repo.status);
    const base = ((await repo.json()) as { default_branch: string }).default_branch;
    const ref = await f(`${api}/git/ref/heads/${encodeURIComponent(base)}`, { headers: h }); if (!ref.ok) return why(ref.status);
    const sha = ((await ref.json()) as { object: { sha: string } }).object.sha;
    // Everything is computed before anything is written, so a file that cannot be merged leaves the repository untouched.
    const plan: { path: string; content: string; sha?: string }[] = [];
    for (const { file, path } of o.files) {
      if (!o.ops.some((x) => x.file === file)) continue;
      const got = await f(`${api}/contents/${enc(path)}?ref=${encodeURIComponent(base)}`, { headers: h });
      let current: string | null = null; let fileSha: string | undefined;
      if (got.ok) { const j = (await got.json()) as { content: string; sha: string }; current = text(j.content); fileSha = j.sha; } else if (got.status !== 404) return why(got.status);
      let merged: string;
      try { merged = applyOps(current, o.ops, file); } catch { return { ok: false, reason: 'invalid' }; }
      if (merged !== current) plan.push({ path, content: merged, sha: fileSha });
    }
    if (!plan.length) return { ok: false, reason: 'nochange' };
    const mk = await f(`${api}/git/refs`, { method: 'POST', headers: h, body: JSON.stringify({ ref: `refs/heads/${o.branch}`, sha }) });
    if (mk.status === 422) return { ok: false, reason: 'exists' }; if (!mk.ok) return why(mk.status);
    for (const p of plan) {
      const put = await f(`${api}/contents/${enc(p.path)}`, { method: 'PUT', headers: h, body: JSON.stringify({ message: o.title, content: bytes(p.content), branch: o.branch, ...(p.sha ? { sha: p.sha } : {}) }) });
      if (!put.ok) return why(put.status);
    }
    const pr = await f(`${api}/pulls`, { method: 'POST', headers: h, body: JSON.stringify({ title: o.title, head: o.branch, base, body: o.body }) });
    if (!pr.ok) return why(pr.status);
    const url = ((await pr.json()) as { html_url: string }).html_url;
    return url.startsWith('https://github.com/') ? { ok: true, url } : { ok: false, reason: 'other' };
  } catch { return { ok: false, reason: 'network' }; }
}
