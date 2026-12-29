/**
 * Las credenciales de una compilación: se leen todas en un sitio y se anota en qué estado está la de cada fuente, sin ninguna parte
 * de su valor.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  CredentialFileError, EXPIRY_WARNING_DAYS, credentialValue, sourceCredentials, type CredentialReport, type SourceStatus, type WrappedConfig,
} from '@git-wrapped/core';
import { HttpError, request } from '@git-wrapped/collect';

type Env = Record<string, string | undefined>;
export const readSecretFile = (path: string): string => readFileSync(path, 'utf8');

/** Las variables con credenciales que esta configuración va a usar. */
export function credentialNames(cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>, env: Env): string[] {
  const names = new Set(cfg.sources.flatMap((s) => sourceCredentials(s).map((c) => c.name)));
  if (env.GITHUB_APP_ID?.trim()) names.add('GITHUB_APP_PRIVATE_KEY');
  if (cfg.encrypt) names.add('WRAPPED_MASTER_KEY');
  return [...names];
}

/** El entorno con las credenciales ya leídas, y las que no se han podido leer. */
export function readCredentials(cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>, env: Env): { env: Env; failed: CredentialFileError[] } {
  const out: Env = { ...env };
  const failed: CredentialFileError[] = [];
  for (const name of credentialNames(cfg, env)) {
    try { out[name] = credentialValue(env, name, readSecretFile); } catch (e) {
      if (!(e instanceof CredentialFileError)) throw e;
      out[name] = undefined;
      failed.push(e);
    }
  }
  return { env: out, failed };
}

/** Como `readCredentials`, pero un archivo ilegible detiene la compilación. */
export function resolveEnv(cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>, env: Env): Env {
  const got = readCredentials(cfg, env);
  if (got.failed[0]) throw got.failed[0];
  return got.env;
}

const sourceLabel = (s: WrappedConfig['sources'][number]): string => {
  const at = s as { org?: string; workspace?: string; organization?: string; host?: string; name?: string };
  return at.name ?? at.org ?? at.workspace ?? at.organization ?? at.host ?? s.type;
};

/** El estado de partida de cada fuente: hay valor, no lo hay o se usará la GitHub App. */
export function sourceStatuses(cfg: Pick<WrappedConfig, 'sources' | 'encrypt'>, env: Env): SourceStatus[] {
  return cfg.sources.map((s, source) => {
    const app = s.type === 'github' && !s.host && !!env.GITHUB_APP_ID?.trim() && !env[s.token_env];
    const credentials = sourceCredentials(s).map(({ field, name }) => ({ field, name, state: env[name] ? 'present' as const : app && field === 'token_env' ? 'app' as const : 'missing' as const }));
    // Un sitio cifrado no nombra a nadie, tampoco las organizaciones.
    return { source, type: s.type, ...(cfg.encrypt ? {} : { label: sourceLabel(s) }), credentials };
  }).filter((s) => s.credentials.length);
}

const DENIED = /la credencial no permite leer|No se pudo clonar[\s\S]*(Authentication failed|Permission denied \(publickey|HTTP Basic: Access denied|returned error: 40[13])/;

/**
 * Si el proveedor ha rechazado la credencial: la API responde 401 o 403 (no por un límite de uso), ningún repositorio deja leer con
 * ella o git no puede autenticarse. El error del proveedor puede venir como causa de otro.
 */
export function isRejection(e: unknown): boolean {
  if (e instanceof HttpError) return (e.status === 401 || e.status === 403) && !e.limited;
  return e instanceof Error && (DENIED.test(e.message) || isRejection(e.cause));
}

/** Anota la fecha de caducidad de la credencial principal de una fuente, si es válida, y avisa cuando está cerca. */
export function noteExpiry(status: SourceStatus | undefined, expires: string | null | undefined, now: Date): void {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(expires ?? '')?.[0];
  const token = status?.credentials.find((c) => c.field === 'token_env' && c.state === 'present');
  if (!day || !token) return;
  token.expires = day;
  if (Date.parse(`${day}T00:00:00Z`) - now.getTime() <= EXPIRY_WARNING_DAYS * 86_400_000) token.state = 'expiring';
}

/** La caducidad de un token de GitLab (personal o de grupo). Si no se puede saber, no pasa nada: es solo un aviso. */
export async function gitlabExpiry(host: string, token: string, f: typeof fetch): Promise<string | undefined> {
  try {
    const res = await request(f, `https://${host}/api/v4/personal_access_tokens/self`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': 'git-wrapped' } }, 0);
    const at = ((await res.json()) as { expires_at?: unknown }).expires_at;
    return typeof at === 'string' ? at : undefined;
  } catch { return undefined; }
}

export const credentialReport = (sources: SourceStatus[], now: Date): CredentialReport => ({ at: now.toISOString(), sources });

/**
 * Deja el informe de una compilación fallida en el sitio que sigue publicado. Solo escribe si su carpeta ya existe, con un
 * archivo temporal para que nadie lo lea a medias.
 */
export function writeStatusFile(path: string, report: CredentialReport): void {
  if (!existsSync(dirname(path))) return;
  writeFileSync(`${path}.tmp`, JSON.stringify(report));
  renameSync(`${path}.tmp`, path);
}
