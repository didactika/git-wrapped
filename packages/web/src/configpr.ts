import { Document, parseDocument } from 'yaml';

/** Puts the given top-level keys into a configuration file, keeping everything else (and its comments) as it was. */
export function mergeConfig(existing: string | null, patch: Record<string, unknown>): string {
  const doc = existing ? parseDocument(existing) : new Document({});
  if (doc.errors.length) throw new Error('invalid-yaml');
  for (const [k, v] of Object.entries(patch)) doc.set(k, doc.createNode(v));
  return String(doc);
}

export type PrResult = { ok: true; url: string } | { ok: false; reason: 'unauthorized' | 'forbidden' | 'notfound' | 'exists' | 'invalid' | 'nochange' | 'network' | 'other' };
const API = 'https://api.github.com';
const bytes = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const text = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const why = (s: number): PrResult => ({ ok: false, reason: s === 401 ? 'unauthorized' : s === 403 ? 'forbidden' : s === 404 ? 'notfound' : s === 422 ? 'invalid' : 'other' });

/** Opens a pull request that applies `patch` to the configuration file, with the administrator's own session. Nothing is merged. */
export async function openConfigPr(o: { token: string; repository: string; path: string; patch: Record<string, unknown>; title: string; body: string; branch: string; fetch?: typeof fetch }): Promise<PrResult> {
  if (!/^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(o.repository) || /\.\./.test(o.path)) return { ok: false, reason: 'notfound' };
  const f = o.fetch ?? fetch;
  const h = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${o.token}`, 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' };
  const api = `${API}/repos/${o.repository}`;
  try {
    const repo = await f(api, { headers: h }); if (!repo.ok) return why(repo.status);
    const base = ((await repo.json()) as { default_branch: string }).default_branch;
    const ref = await f(`${api}/git/ref/heads/${encodeURIComponent(base)}`, { headers: h }); if (!ref.ok) return why(ref.status);
    const sha = ((await ref.json()) as { object: { sha: string } }).object.sha;
    const file = await f(`${api}/contents/${o.path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(base)}`, { headers: h });
    let current: string | null = null; let fileSha: string | undefined;
    if (file.ok) { const j = (await file.json()) as { content: string; sha: string }; current = text(j.content); fileSha = j.sha; } else if (file.status !== 404) return why(file.status);
    let merged: string;
    try { merged = mergeConfig(current, o.patch); } catch { return { ok: false, reason: 'invalid' }; }
    const mk = await f(`${api}/git/refs`, { method: 'POST', headers: h, body: JSON.stringify({ ref: `refs/heads/${o.branch}`, sha }) });
    if (mk.status === 422) return { ok: false, reason: 'exists' }; if (!mk.ok) return why(mk.status);
    const put = await f(`${api}/contents/${o.path.split('/').map(encodeURIComponent).join('/')}`, { method: 'PUT', headers: h, body: JSON.stringify({ message: o.title, content: bytes(merged), branch: o.branch, ...(fileSha ? { sha: fileSha } : {}) }) });
    if (!put.ok) return why(put.status);
    const pr = await f(`${api}/pulls`, { method: 'POST', headers: h, body: JSON.stringify({ title: o.title, head: o.branch, base, body: o.body }) });
    if (!pr.ok) return why(pr.status);
    return { ok: true, url: ((await pr.json()) as { html_url: string }).html_url };
  } catch { return { ok: false, reason: 'network' }; }
}
