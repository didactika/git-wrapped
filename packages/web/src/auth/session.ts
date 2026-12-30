/** The session lives in sessionStorage only (never localStorage, never the URL) and expires on its own. */
/** The platform that signed the visitor in, or how a demo or a personal link entered. */
export type Provider = 'github' | 'gitlab' | 'gitea' | 'forgejo' | 'codeberg' | 'bitbucket' | 'azure-devops' | 'demo' | 'link';
export type Role = 'person' | 'admin';

/** `key` travels only from where it is read to the key store (`keystore.ts`): a stored session never carries it. */
export interface Access { file: string; key?: string; admin?: boolean }
export interface Session {
  provider: Provider;
  host?: string;
  login: string;
  name: string;
  /** The stable identity of the account, compared with the one the site publishes (see `IndexAccount.uid`). */
  uid?: string;
  /** OAuth token. Empty for the demo, for personal links and once nothing needs it any more. */
  token: string;
  /** Milliseconds since the epoch. */
  expiresAt: number;
  /** Gitea family and Bitbucket: what the sign-in service signed at the exchange; it asks for it before giving a key. */
  proof?: string;
  /** GitHub where the administration saves: the moment of this sign-in, signed by the sign-in service. */
  signinProof?: string;
  /** OAuth scopes granted, separated by spaces. */
  scope?: string;
  /** Only for the demo: the one role the visitor entered with. */
  role?: Role;
  /** Encrypted instances: the personal file and key returned after sign-in or read from a personal link. */
  access?: Access;
  /** Encrypted instance and the sign-in has no Wrapped in the data (it may still administer). */
  denied?: boolean;
}

export interface Pending { state: string; provider: Exclude<Provider, 'demo' | 'link'>; host?: string; tenant?: string; nonce?: string; verifier?: string; scope: string; next: string; redirectUri: string }

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const SESSION = 'gw:session';
const PENDING = 'gw:oauth';
const NEXT = 'gw:next';
/** A browser session lasts this long when the provider gives no expiry of its own. */
export const SESSION_MS = 8 * 3600_000;

export function defaultStore(): Store | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { return null; }
}

function read<T>(key: string, store: Store | null): T | null {
  try { const raw = store?.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function write(key: string, value: unknown, store: Store | null): void {
  try { store?.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable: the session lasts this page only */ }
}

let memory: Session | null = null;

export function loadSession(now = Date.now(), store: Store | null = defaultStore()): Session | null {
  const s = read<Session>(SESSION, store) ?? memory;
  if (!s || typeof s.login !== 'string' || typeof s.expiresAt !== 'number') return null;
  if (s.expiresAt <= now) { clearSession(store); return null; }
  return s;
}
/** The stored session when it has already ended, so that its token can still be revoked. */
export function expiredSession(now = Date.now(), store: Store | null = defaultStore()): Session | null {
  const s = read<Session>(SESSION, store);
  return s && typeof s.expiresAt === 'number' && s.expiresAt <= now ? s : null;
}
export function saveSession(s: Session, store: Store | null = defaultStore()): void { memory = s; write(SESSION, s, store); }
export function clearSession(store: Store | null = defaultStore()): void { memory = null; try { store?.removeItem(SESSION); } catch { /* nothing to clear */ } }

export const savePending = (p: Pending, store: Store | null = defaultStore()): void => write(PENDING, p, store);
export function takePending(store: Store | null = defaultStore()): Pending | null {
  const p = read<Pending>(PENDING, store);
  try { store?.removeItem(PENDING); } catch { /* ignore */ }
  return p;
}
export const rememberNext = (hash: string, store: Store | null = defaultStore()): void => { try { store?.setItem(NEXT, hash); } catch { /* ignore */ } };
export function takeNext(store: Store | null = defaultStore()): string | null {
  try { const n = store?.getItem(NEXT) ?? null; store?.removeItem(NEXT); return n; } catch { return null; }
}

/** Signing out forgets everything this page kept. */
export function signOut(store: Store | null = defaultStore()): void {
  clearSession(store);
  try { store?.removeItem(PENDING); store?.removeItem(NEXT); store?.removeItem('gw:draft'); } catch { /* ignore */ }
}

export const hasScope = (s: Session | null, scope: string): boolean => !!s && (s.scope ?? '').split(/[ ,]+/).includes(scope);

/** GitHub Apps return no scopes (their permissions come from the installation), OAuth Apps always return them. */
export const isAppToken = (s: Session | null): boolean => !!s && s.provider === 'github' && s.scope === '';
/** The token may write to the repository: an App token (permissions are the installation's) or an OAuth token with `repo`. */
export const canWriteRepo = (s: Session | null): boolean => isAppToken(s) || hasScope(s, 'repo');
