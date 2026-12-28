import { resolveProviders, type Account, type ResolvedProvider, type WrappedConfig } from '@git-wrapped/core';

export interface PublicAuth {
  /** Proveedores visibles, en el orden en que se ofrecen. */
  providers?: ResolvedProvider[];
  /** Formas anteriores, derivadas de `providers`, para clientes que aún las leen. */
  github?: { clientId: string; proxy: string };
  gitlab?: { host: string; clientId: string }[];
  keyProxy?: string;
}

export interface WorkerAccount { file: string; key: string; admin: boolean }

const trimSlash = (u: string) => u.replace(/\/+$/, '');
const normHost = (h: string) => h.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');

/** Parte pública de la configuración de inicio de sesión (nunca contiene secretos). Solo se publican los proveedores configurados y visibles. */
export function publicAuth(cfg: WrappedConfig): PublicAuth {
  const out: PublicAuth = {};
  const providers = resolveProviders(cfg.auth);
  if (providers.length) {
    out.providers = providers;
    const gh = providers.find((p) => p.type === 'github');
    if (gh?.proxy) out.github = { clientId: gh.clientId, proxy: gh.proxy };
    const gl = providers.filter((p) => p.type === 'gitlab');
    if (gl.length) out.gitlab = gl.map((p) => ({ host: p.host as string, clientId: p.clientId }));
  }
  if (cfg.auth.key_proxy) out.keyProxy = trimSlash(cfg.auth.key_proxy);
  return out;
}

/** Cuentas de una persona que sirven para iniciar sesión (GitHub y GitLab). */
export function loginAccounts(accounts: Account[]): Account[] {
  return accounts.filter((a) => a.platform === 'github' || a.platform === 'gitlab');
}

/** Clave de búsqueda del Worker: `github:<login>` o `gitlab:<host>:<login>`, en minúsculas. */
export function workerKey(a: Account): string {
  const login = a.login.toLowerCase();
  return a.platform === 'github' ? `github:${login}` : `gitlab:${normHost(a.host ?? 'gitlab.com')}:${login}`;
}

/** Mapa `ACCOUNTS` del servicio: cada cuenta de GitHub o GitLab de una persona apunta a su archivo y su clave. */
export function workerAccounts(
  people: { accounts: Account[]; file: string; key: string }[],
  admins: string[],
): Record<string, WorkerAccount> {
  const adminSet = new Set(admins.map((x) => x.toLowerCase()));
  const map: Record<string, WorkerAccount> = {};
  for (const p of people) {
    const accs = loginAccounts(p.accounts);
    const admin = accs.some((a) => adminSet.has(a.login.toLowerCase()));
    for (const a of accs) map[workerKey(a)] = { file: p.file, key: p.key, admin };
  }
  return map;
}
