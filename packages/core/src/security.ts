/**
 * Funciones de seguridad compartidas por el motor, la CLI y la web. No dependen de Node ni del navegador.
 */

/** Identificador válido de persona: sirve como nombre de archivo y como parte de una URL sin escapar nada. */
export const SAFE_ID = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$/;
export const SAFE_ID_HELP = 'solo letras, cifras, punto, guion y guion bajo (máximo 64), sin empezar por punto ni guion';

export const isSafeId = (s: string): boolean => SAFE_ID.test(s) && !s.includes('..');

/** Convierte un texto cualquiera (usuario, correo) en un identificador válido. Nunca devuelve una cadena vacía. */
export function safeId(raw: string, fallback = 'user'): string {
  const s = raw.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/\.{2,}/g, '.').replace(/^[.-]+/, '').slice(0, 64);
  return s || fallback;
}

/** Código de idioma BCP 47 sencillo: «es», «pt-BR». */
export const LANG_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
/** Nombre de servidor con puerto opcional, sin esquema ni ruta. */
export const HOSTNAME = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;
/** Nombre de usuario u organización de GitHub o grupo de GitLab (con subgrupos). */
export const ACCOUNT_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/;
/** Nombre de variable de entorno. */
export const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

const SECRET_PATTERNS: RegExp[] = [
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bghs_[A-Za-z0-9_-]{20,}(?:\.[A-Za-z0-9_-]+)*/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bglpat-[A-Za-z0-9_-]{16,}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/gi,
  /\bBasic\s+[A-Za-z0-9+/=]{12,}/g,
  /\bAT(?:ATT|BB|CTT)[A-Za-z0-9_=-]{16,}/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi,
];

/** Variables de entorno cuyo nombre indica un secreto. */
export const SECRET_ENV_NAME = /(TOKEN|SECRET|PASSWORD|PASSWD|PRIVATE_KEY|MASTER_KEY|API_KEY|CREDENTIAL)/i;

/** Nombres de las variables de entorno con credenciales que la configuración de fuentes declara (`token_env`, `user_env`, claves ssh…). */
export function credentialEnvNames(sources: readonly object[]): string[] {
  const out = new Set<string>();
  for (const s of sources) for (const [k, v] of Object.entries(s)) if (/_env$/.test(k) && k !== 'user_env' && k !== 'known_hosts_env' && typeof v === 'string') out.add(v);
  return [...out];
}

/** Valores secretos presentes en el entorno (los de longitud corta no se consideran: no son claves). */
export function secretsFromEnv(env: Record<string, string | undefined>, extraNames: Iterable<string> = []): string[] {
  const names = new Set<string>(extraNames);
  for (const k of Object.keys(env)) if (SECRET_ENV_NAME.test(k)) names.add(k);
  const out = new Set<string>();
  for (const n of names) { const v = env[n]; if (v && v.length >= 8) out.add(v); }
  return [...out];
}

/** Sustituye los secretos conocidos y los formatos habituales de token por «***». Se usa en mensajes de error y registros. */
export function redact(text: string, secrets: Iterable<string | undefined> = []): string {
  let out = text;
  for (const s of secrets) if (s && s.length >= 8) out = out.split(s).join('***');
  for (const re of SECRET_PATTERNS) out = out.replace(re, (m, g1) => (typeof g1 === 'string' && /:\/\/$/.test(g1) ? `${g1}***@` : /^bearer\s/i.test(m) ? 'Bearer ***' : '***'));
  return out;
}

/** Quita las barras finales sin expresiones regulares (evita retrocesos polinómicos). */
export function trimSlashes(s: string): string {
  let end = s.length;
  while (end > 0 && s[end - 1] === '/') end--;
  return s.slice(0, end);
}

/** Lo que se publica de un usuario: si es una dirección de correo (Azure DevOps identifica así las cuentas), solo su parte local. */
export const publicLogin = (login: string): string => (/^[^\s@]+@[^\s@]+$/.test(login) ? login.slice(0, login.indexOf('@')) : login);

/** Oculta la mayor parte del correo: «ana@x.io» pasa a «an***@x.io». */
export function maskEmails(text: string): string {
  return text.replace(/([^\s<>@"']{1,2})[^\s<>@"']*@([^\s<>"']+)/g, '$1***@$2');
}
