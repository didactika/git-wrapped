/** Running by hand the workflow that publishes the site (workflow_dispatch). Pure functions: the token travels only in the request headers. */
export type SyncFailure = 'unauthorized' | 'forbidden' | 'notfound' | 'invalid' | 'network' | 'other';
export type SyncResult = { ok: true; ref: string } | { ok: false; reason: SyncFailure; status?: number };

const API = 'https://api.github.com';
export const validRepository = (s: string): boolean => /^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(s);
export const validLogin = (s: string): boolean => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(s);
/** Removes the at sign and the spaces that slip in when an account name is copied. */
export const cleanLogin = (s: string | undefined): string => (s ?? '').trim().replace(/^@/, '');

export function failure(status: number): SyncResult {
  const reason: SyncFailure = status === 401 ? 'unauthorized' : status === 403 ? 'forbidden' : status === 404 ? 'notfound' : status === 422 ? 'invalid' : 'other';
  return { ok: false, reason, status };
}

/** Body of the dispatch request: the default branch and, if asked, the `login` input. */
export function dispatchBody(ref: string, login?: string): { ref: string; inputs?: { login: string } } {
  const l = cleanLogin(login);
  return l ? { ref, inputs: { login: l } } : { ref };
}

/** Runs the `workflow` of `repo` ("owner/name") on its default branch; `login` (optional) arrives as a workflow input. `f` lets tests replace fetch. */
export async function dispatchWorkflow(repo: string, workflow: string, token: string, login?: string, f: typeof fetch = fetch): Promise<SyncResult> {
  if (!validRepository(repo)) return { ok: false, reason: 'notfound' };
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' };
  try {
    const info = await f(`${API}/repos/${repo}`, { headers });
    if (!info.ok) return failure(info.status);
    const ref = ((await info.json()) as { default_branch?: string }).default_branch;
    if (!ref) return { ok: false, reason: 'other', status: info.status };
    const res = await f(`${API}/repos/${repo}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(dispatchBody(ref, login)),
    });
    return res.ok ? { ok: true, ref } : failure(res.status);
  } catch {
    return { ok: false, reason: 'network' };
  }
}

