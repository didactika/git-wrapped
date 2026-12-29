import { AUTH_TYPES, accountKey, azureIdentity, defaultHostOf, normalizeHost, publicLogin, resolveProviders, trimSlashes, usesNumericId, type Account, type ResolvedProvider, type WrappedConfig } from '@git-wrapped/core';
import { pinnedOnly, type Identify } from './identity';

export interface PublicAuth {
  /** Proveedores visibles, en el orden en que se ofrecen. */
  providers?: ResolvedProvider[];
  /** Formas anteriores, derivadas de `providers`, para clientes que aún las leen. */
  github?: { clientId: string; proxy: string };
  gitlab?: { host: string; clientId: string }[];
  keyProxy?: string;
}

/** Entrada de `ACCOUNTS`. Sin `file` ni `key`: quien administra y no tiene Wrapped. */
export interface WorkerAccount { file?: string; key?: string; admin: boolean; /** GitHub, GitLab y Gitea: el identificador que debe dar el proveedor. */ id?: string }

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

/** Las cuentas que nombra una entrada de `admins`: las configuradas en `people` o, si no hay ninguna, la que el nombre permite saber. */
function accountsOfAdmin(entry: string, known: Account[], providers: ResolvedProvider[]): Account[] {
  const listed = loginAccounts(known).filter((a) => adminName(a) === entry.toLowerCase());
  const guess = listed.length ? undefined : adminAccount(entry, providers);
  return guess ? [guess] : listed;
}

/** Todas las cuentas de las que hace falta saber el identificador: las de las personas y las de quien administra. */
export function identifiable(accounts: Account[], admins: string[], opts: { known?: Account[]; providers?: ResolvedProvider[] } = {}): Account[] {
  return [...loginAccounts(accounts), ...admins.flatMap((e) => accountsOfAdmin(e, opts.known ?? [], opts.providers ?? []))];
}

/** La cuenta solo sirve si se sabe quién es: en GitHub, GitLab y Gitea, con un identificador que no haya cambiado. */
const usable = (a: Account, identify: Identify): string | undefined => {
  if (!usesNumericId(a.platform)) return '';
  const who = identify(a);
  return who.problem ? undefined : who.id;
};

/** Lo que un sitio sin cifrar publica de una cuenta para que la web la reconozca; vacío si no hay nada estable que publicar. */
export async function publicIdentity(a: Account, identify: Identify): Promise<string | undefined> {
  if (a.platform === 'azure-devops') return a.tenant && a.subject ? azureIdentity(a.tenant, a.subject) : undefined;
  // Con un identificador fijado se publica ese aunque el proveedor dé otro: así quien ocupe el nombre no se reconoce.
  return usesNumericId(a.platform) ? identify(a).id : undefined;
}

/** Identificadores de cada entrada publicada de `admins`: con ellos, la web no reconoce a quien administra solo por el nombre. */
export async function adminIdentities(admins: string[], identify: Identify, opts: { known?: Account[]; providers?: ResolvedProvider[] } = {}): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  for (const entry of admins) {
    const ids = await Promise.all(accountsOfAdmin(entry, opts.known ?? [], opts.providers ?? []).map((a) => publicIdentity(a, identify)));
    const found = [...new Set(ids.filter((x): x is string => !!x))];
    if (found.length) out[publicLogin(entry)] = found;
  }
  return out;
}

/** Las cuentas, escritas como en `admins`, que no tienen el rol aunque otra de la misma persona sí figure en `admins`. */
export function accountsWithoutRole(people: { accounts: Account[] }[], admins: string[]): string[] {
  const listed = new Set(admins.map((x) => x.toLowerCase()));
  return [...new Set(people.flatMap((p) => {
    const names = loginAccounts(p.accounts).map(adminName);
    return names.some((n) => listed.has(n)) ? names.filter((n) => !listed.has(n)) : [];
  }))];
}

/**
 * Mapa `ACCOUNTS` del servicio: cada cuenta con inicio de sesión de una persona apunta a su archivo y su clave.
 * El rol de administración es de la cuenta escrita en `admins`, no de la persona: sus demás cuentas abren su Wrapped sin él.
 * Quien está en `admins` y no tiene Wrapped recibe una entrada solo con el rol; `unresolved` son las entradas de `admins`
 * de las que no se puede saber la cuenta. Una cuenta de GitHub, GitLab o Gitea sin identificador, o cuyo identificador ha cambiado,
 * queda fuera: no se entrega ninguna clave por un nombre de usuario.
 */
export function workerAccounts(
  people: { accounts: Account[]; file: string; key: string }[],
  admins: string[],
  opts: { known?: Account[]; providers?: ResolvedProvider[]; identify?: Identify } = {},
): { accounts: Record<string, WorkerAccount>; unresolved: string[] } {
  const identify = opts.identify ?? pinnedOnly;
  const withId = (id: string) => (id ? { id } : {});
  const adminSet = new Set(admins.map((x) => x.toLowerCase()));
  const map: Record<string, WorkerAccount> = {};
  const found = new Set<string>();
  for (const p of people) {
    for (const a of loginAccounts(p.accounts)) {
      const k = workerKey(a);
      const id = usable(a, identify);
      if (!k || id === undefined) continue;
      // La misma clave escrita dos veces es la misma cuenta: basta con que una de las dos figure en `admins`.
      map[k] = { file: p.file, key: p.key, admin: adminSet.has(adminName(a)) || !!map[k]?.admin, ...withId(id) };
      found.add(adminName(a));
    }
  }
  const unresolved: string[] = [];
  for (const entry of admins) {
    const name = entry.toLowerCase();
    if (found.has(name)) continue;
    let some = false;
    for (const a of accountsOfAdmin(entry, opts.known ?? [], opts.providers ?? [])) {
      const k = workerKey(a);
      const id = usable(a, identify);
      if (!k || id === undefined) continue;
      some = true;
      const had = map[k];
      map[k] = had ? { ...had, admin: true } : { admin: true, ...withId(id) };
    }
    if (!some) unresolved.push(entry);
  }
  return { accounts: map, unresolved };
}
