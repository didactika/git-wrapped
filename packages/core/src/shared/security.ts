/**
 * Security functions shared by the engine, the CLI and the web. They depend on neither Node nor the browser.
 */

/** Valid identifier of a person: it serves as a file name and as part of a URL without escaping anything. */
export const SAFE_ID = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$/;

export const isSafeId = (s: string): boolean => SAFE_ID.test(s) && !s.includes('..');

/** Turns any text (user, e-mail) into a valid identifier. Never returns an empty string. */
export function safeId(raw: string, fallback = 'user'): string {
  const s = raw
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.-]+/, '')
    .slice(0, 64);
  return s || fallback;
}

/** Simple BCP 47 language code: “es”, “pt-BR”. */
export const LANG_CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
/** Server name with optional port, without scheme or path. */
export const HOSTNAME = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;
/** Name of a GitHub user or organisation or of a GitLab group (with subgroups). */
export const ACCOUNT_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/;
/** Name of an environment variable. */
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

/** Environment variables whose name indicates a secret. */
export const SECRET_ENV_NAME = /(TOKEN|SECRET|PASSWORD|PASSWD|PRIVATE_KEY|MASTER_KEY|API_KEY|CREDENTIAL)/i;

/** Names of the environment variables with credentials that the source configuration declares (`token_env`, `user_env`, ssh keys…). */
export function credentialEnvNames(sources: readonly object[]): string[] {
  const out = new Set<string>();
  for (const s of sources)
    for (const [k, v] of Object.entries(s))
      if (/_env$/.test(k) && k !== 'user_env' && k !== 'known_hosts_env' && typeof v === 'string') out.add(v);
  return [...out];
}

/** Secret values present in the environment (short ones are not considered: they are not keys). */
export function secretsFromEnv(env: Record<string, string | undefined>, extraNames: Iterable<string> = []): string[] {
  const names = new Set<string>(extraNames);
  for (const k of Object.keys(env)) if (SECRET_ENV_NAME.test(k)) names.add(k);
  const out = new Set<string>();
  for (const n of names) {
    const v = env[n];
    if (v && v.length >= 8) out.add(v);
  }
  return [...out];
}

/** Replaces known secrets and the usual token formats with “***”. Used in error messages and logs. */
export function redact(text: string, secrets: Iterable<string | undefined> = []): string {
  let out = text;
  for (const s of secrets) if (s && s.length >= 8) out = out.split(s).join('***');
  for (const re of SECRET_PATTERNS)
    out = out.replace(re, (m, g1) =>
      typeof g1 === 'string' && /:\/\/$/.test(g1) ? `${g1}***@` : /^bearer\s/i.test(m) ? 'Bearer ***' : '***',
    );
  return out;
}

/** Removes trailing slashes without regular expressions (avoids polynomial backtracking). */
export function trimSlashes(s: string): string {
  let end = s.length;
  while (end > 0 && s[end - 1] === '/') end--;
  return s.slice(0, end);
}

/** What is published of a user: if it is an e-mail address (Azure DevOps identifies accounts that way), only its local part. */
export const publicLogin = (login: string): string =>
  /^[^\s@]+@[^\s@]+$/.test(login) ? login.slice(0, login.indexOf('@')) : login;

/** Hides most of the e-mail address: “ana@x.io” becomes “an***@x.io”. */
export function maskEmails(text: string): string {
  return text.replace(/([^\s<>@"']{1,2})[^\s<>@"']*@([^\s<>"']+)/g, '$1***@$2');
}
