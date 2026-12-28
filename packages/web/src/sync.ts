/** Lanzar a mano el flujo que publica el sitio (workflow_dispatch). Funciones puras: el token solo viaja en las cabeceras de la petición. */
export type SyncFailure = 'unauthorized' | 'forbidden' | 'notfound' | 'invalid' | 'network' | 'other';
export type SyncResult = { ok: true; ref: string } | { ok: false; reason: SyncFailure; status?: number };

const API = 'https://api.github.com';
export const validRepository = (s: string): boolean => /^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(s);
export const validLogin = (s: string): boolean => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(s);
/** Quita la arroba y los espacios que se cuelan al copiar un nombre de cuenta. */
export const cleanLogin = (s: string | undefined): string => (s ?? '').trim().replace(/^@/, '');

export function failure(status: number): SyncResult {
  const reason: SyncFailure = status === 401 ? 'unauthorized' : status === 403 ? 'forbidden' : status === 404 ? 'notfound' : status === 422 ? 'invalid' : 'other';
  return { ok: false, reason, status };
}

/** Cuerpo de la petición de dispatch: la rama por defecto y, si se pide, la entrada `login`. */
export function dispatchBody(ref: string, login?: string): { ref: string; inputs?: { login: string } } {
  const l = cleanLogin(login);
  return l ? { ref, inputs: { login: l } } : { ref };
}

/** Lanza el flujo `workflow` de `repo` («propietario/nombre») en su rama por defecto; `login` (opcional) llega como entrada del flujo. `f` permite sustituir fetch en las pruebas. */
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

/** Enlaces para abrir el modo en directo con la cuenta ya indicada. */
export const liveHref = (login?: string | null): string => (login ? `#/live?login=${encodeURIComponent(login)}` : '#/live');
export const isLiveHash = (h: string): boolean => h === '#/live' || h.startsWith('#/live?');
export function liveLogin(h: string): string | null {
  const m = /^#\/live\?(?:[^#]*&)?login=([^&]+)/.exec(h);
  if (!m) return null;
  try { const l = cleanLogin(decodeURIComponent(m[1] as string)); return validLogin(l) ? l : null; } catch { return null; }
}
