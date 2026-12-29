/**
 * Credenciales de la instancia: cómo se leen del entorno (`NOMBRE` o `NOMBRE_FILE`), cómo está desplegada la aplicación y en qué
 * estado está cada una. No depende de Node: quien lee archivos aporta la función de lectura. Nada de aquí contiene un valor secreto,
 * salvo lo que devuelven `credentialValue` y `resolveCredentials`.
 */
import { CodedError } from './messages';

type Env = Record<string, string | undefined>;

/** Cómo está desplegada la aplicación. Es lo único del entorno que se publica. */
export const DEPLOYMENTS = ['github-actions', 'gitlab-ci', 'compose', 'kubernetes', 'manual'] as const;
export type Deployment = (typeof DEPLOYMENTS)[number];

/** `GW_DEPLOYMENT` si es una de las conocidas (la fijan Compose, Kubernetes y Helm); si no, lo que se reconoce del entorno. */
export function deploymentOf(env: Env): Deployment {
  const said = DEPLOYMENTS.find((d) => d === env.GW_DEPLOYMENT);
  if (said) return said;
  if (env.GITHUB_ACTIONS === 'true') return 'github-actions';
  if (env.GITLAB_CI === 'true') return 'gitlab-ci';
  return env.KUBERNETES_SERVICE_HOST ? 'kubernetes' : 'manual';
}

/** El archivo de `NOMBRE_FILE` existe y no se puede leer. El mensaje nombra la variable y nada más. */
export class CredentialFileError extends CodedError {
  constructor(readonly variable: string) { super('credential.unreadable', { variable }); }
}

/**
 * El valor de una credencial. El archivo de `NOMBRE_FILE` tiene prioridad sobre `NOMBRE`; uno que no existe o está vacío (el hueco que
 * dejan Compose y Kubernetes para lo que no se usa) no cuenta. En un valor de una línea, el salto de línea del final no forma parte de él.
 */
export function credentialValue(env: Env, name: string, read: (path: string) => string): string | undefined {
  const file = env[`${name}_FILE`];
  if (file) {
    let text = '';
    try { text = read(file); } catch (e) { if ((e as { code?: string }).code !== 'ENOENT') throw new CredentialFileError(name); }
    let end = text.length;
    while (end > 0 && (text[end - 1] === '\n' || text[end - 1] === '\r')) end--;
    // Una clave de varias líneas (PEM, ssh) se entrega tal como está en el archivo.
    if (end) return text.slice(0, end).includes('\n') ? text : text.slice(0, end);
  }
  return env[name] || undefined;
}

/** Una copia del entorno con cada credencial de `names` ya leída en su variable. */
export function resolveCredentials<E extends Env>(env: E, names: Iterable<string>, read: (path: string) => string): E {
  const out: Env = { ...env };
  for (const n of names) out[n] = credentialValue(env, n, read);
  return out as E;
}

export const CREDENTIAL_FIELDS = ['token_env', 'user_env', 'ssh_key_env', 'known_hosts_env'] as const;
export type CredentialField = (typeof CREDENTIAL_FIELDS)[number];

/** Las credenciales que una fuente nombra. */
export function sourceCredentials(source: object): { field: CredentialField; name: string }[] {
  return CREDENTIAL_FIELDS.flatMap((field) => {
    const name = (source as Partial<Record<CredentialField, unknown>>)[field];
    return typeof name === 'string' && name ? [{ field, name }] : [];
  });
}

/** `present`: hay valor. `app`: se usa la GitHub App. `expiring`: el proveedor dice que caduca pronto. */
export type CredentialState = 'present' | 'app' | 'expiring' | 'missing' | 'rejected';
export interface CredentialStatus { field: CredentialField; name: string; state: CredentialState; /** AAAA-MM-DD, si el proveedor la dice. */ expires?: string }
/** `source` es la posición en `sources`; `label` (la organización o el servidor) falta en una instancia cifrada. */
export interface SourceStatus { source: number; type: string; label?: string; credentials: CredentialStatus[] }
/** Lo que se publica en `data/credentials.json`. */
export interface CredentialReport { at: string; sources: SourceStatus[] }

/** Días antes de la caducidad en los que se avisa. */
export const EXPIRY_WARNING_DAYS = 14;
