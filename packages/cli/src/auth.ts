import { AUTH_TYPES, accountKey, defaultHostOf, normalizeHost, resolveProviders, trimSlashes, type Account, type ResolvedProvider, type WrappedConfig } from '@git-wrapped/core';

export interface PublicAuth {
  /** Proveedores visibles, en el orden en que se ofrecen. */
  providers?: ResolvedProvider[];
  /** Formas anteriores, derivadas de `providers`, para clientes que aún las leen. */
  github?: { clientId: string; proxy: string };
  gitlab?: { host: string; clientId: string }[];
  keyProxy?: string;
}

/** Entrada de `ACCOUNTS`. Sin `file` ni `key`: quien administra y no tiene Wrapped. */
export interface WorkerAccount { file?: string; key?: string; admin: boolean }

const trimSlash = trimSlashes;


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

/** Cuentas de una persona que sirven para iniciar sesión: las de las plataformas con proveedor de acceso (GitHub, GitLab, Gitea, Forgejo, Codeberg, Bitbucket Cloud y Azure DevOps). */
export function loginAccounts(accounts: Account[]): Account[] {
  return accounts.filter((a) => (AUTH_TYPES as readonly string[]).includes(a.platform));
}

/**
 * Clave de búsqueda del servicio de claves, en minúsculas: `github:<login>`, `gitlab:<host>:<login>`, `gitea:<host>:<login>`
 * (Forgejo y Codeberg comparten clave con Gitea), `bitbucket:bitbucket.org:<account_id>` y `azure-devops:<tid>:<oid>`.
 * Una cuenta de Azure DevOps sin `tenant` y `subject` no tiene clave: su correo o su nombre de inicio de sesión no la identifican.
 */
export function workerKey(a: Account): string | undefined {
  if (a.platform === 'azure-devops') return a.tenant && a.subject ? `azure-devops:${a.tenant}:${a.subject}`.toLowerCase() : undefined;
  return accountKey(a.platform, a.login, a.host);
}

/** Cómo se escribe una cuenta en `admins`: `usuario` si es de github.com y `servidor/usuario` si es de cualquier otro servidor o plataforma. */
const adminName = (a: Account): string => {
  const host = normalizeHost(a.host ?? '') || defaultHostOf(a.platform);
  const login = a.login.toLowerCase();
  return a.platform === 'github' && (!host || host === 'github.com') ? login : `${host}/${login}`;
};

/** La cuenta que nombra una entrada de `admins` que no está en `people`, si el nombre basta para saberla. */
function adminAccount(entry: string, providers: ResolvedProvider[]): Account | undefined {
  const slash = entry.lastIndexOf('/');
  if (slash < 0) return entry.includes('@') ? undefined : { platform: 'github', login: entry };
  const host = normalizeHost(entry.slice(0, slash));
  const login = entry.slice(slash + 1);
  const type = providers.find((p) => p.host === host && p.type !== 'github')?.type
    ?? (['gitlab', 'codeberg', 'bitbucket'] as const).find((p) => defaultHostOf(p) === host);
  return type && login ? { platform: type, host, login } : undefined;
}

/**
 * Mapa `ACCOUNTS` del servicio: cada cuenta con inicio de sesión de una persona apunta a su archivo y su clave.
 * Quien está en `admins` y no tiene Wrapped recibe una entrada solo con el rol; `unresolved` son las entradas de `admins`
 * de las que no se puede saber la cuenta.
 */
export function workerAccounts(
  people: { accounts: Account[]; file: string; key: string }[],
  admins: string[],
  opts: { known?: Account[]; providers?: ResolvedProvider[] } = {},
): { accounts: Record<string, WorkerAccount>; unresolved: string[] } {
  const adminSet = new Set(admins.map((x) => x.toLowerCase()));
  const map: Record<string, WorkerAccount> = {};
  const found = new Set<string>();
  for (const p of people) {
    const accs = loginAccounts(p.accounts);
    const admin = accs.some((a) => adminSet.has(adminName(a)));
    for (const a of accs) {
      const k = workerKey(a);
      if (!k) continue;
      map[k] = { file: p.file, key: p.key, admin };
      found.add(adminName(a));
    }
  }
  const unresolved: string[] = [];
  for (const entry of admins) {
    const name = entry.toLowerCase();
    if (found.has(name)) continue;
    const listed = loginAccounts(opts.known ?? []).filter((a) => adminName(a) === name);
    const guess = listed.length ? undefined : adminAccount(entry, opts.providers ?? []);
    const keys = (guess ? [guess] : listed).map(workerKey).filter((k): k is string => !!k);
    if (!keys.length) unresolved.push(entry);
    for (const k of keys) {
      const had = map[k];
      map[k] = had ? { ...had, admin: true } : { admin: true };
    }
  }
  return { accounts: map, unresolved };
}
