import { parse, stringify } from 'yaml';
import type { PublicConfig } from '../../../data/site.types';

/** The text of a file of the configuration repository, or the reason it could not be read. */
export type FileState =
  | { state: 'ready'; text: string; origin: 'repo' | 'demo' | 'site'; sha?: string }
  /** The repository answered and the file does not exist yet: the changes create it. */
  | { state: 'missing' }
  | { state: 'unavailable'; reason: 'unauthorized' | 'forbidden' | 'notfound' | 'network' | 'other' | 'norepo' };

const API = 'https://api.github.com';
const decodeB64 = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const SAFE_REPO = /^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/;

/** Reads a file of the repository with the administrator's session (or without a token, for a public repository). */
export async function readRepoFile(repository: string | null | undefined, path: string, token: string, f: typeof fetch = fetch): Promise<FileState> {
  if (!repository || !SAFE_REPO.test(repository) || /\.\./.test(path)) return { state: 'unavailable', reason: 'norepo' };
  try {
    const res = await f(`${API}/repos/${repository}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, { headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
    if (res.status === 404) return token ? { state: 'missing' } : { state: 'unavailable', reason: 'notfound' };
    if (!res.ok) return { state: 'unavailable', reason: res.status === 401 ? 'unauthorized' : res.status === 403 ? 'forbidden' : 'other' };
    const j = (await res.json()) as { content?: string; sha?: string; encoding?: string };
    if (typeof j.content !== 'string' || (j.encoding && j.encoding !== 'base64')) return { state: 'unavailable', reason: 'other' };
    return { state: 'ready', text: decodeB64(j.content), origin: 'repo', sha: j.sha };
  } catch { return { state: 'unavailable', reason: 'network' }; }
}

/** The configuration file of the demonstration: an example of what a real instance keeps, so that every flow can be tried. */
export function demoConfigText(cfg: Pick<PublicConfig, 'title' | 'languages' | 'timezone' | 'publishOn' | 'years'>): string {
  const rule = cfg.years;
  return stringify({
    title: cfg.title, languages: cfg.languages, timezone: cfg.timezone,
    period: { mode: 'calendar-year' }, ...(cfg.publishOn ? { publish_on: cfg.publishOn } : { publish_on: '12-01' }),
    visibility: 'public', people_mode: 'all-contributors', history: 'all',
    sources: [{ type: 'gitea', host: 'git.example.com', owners: ['example-org'], token_env: 'GITEA_TOKEN', repos: { include: ['*'], exclude: [], archived: false, forks: false } }],
    people: [], exclude: [],
    // The published years as the site was built with them, so that the Years page starts from what visitors see.
    ...(rule ? { years: { open: rule.open, ...(rule.automaticFrom !== undefined ? { automatic_from: rule.automaticFrom } : {}), ...(rule.closed.length ? { closed: rule.closed } : {}) } } : {}),
  });
}

/** What the published configuration already says, when the file itself cannot be read. */
export function publicObject(cfg: PublicConfig): Record<string, unknown> {
  const years = cfg.years ? { years: { open: cfg.years.open, ...(cfg.years.automaticFrom !== undefined ? { automatic_from: cfg.years.automaticFrom } : {}), ...(cfg.years.closed.length ? { closed: cfg.years.closed } : {}) } } : {};
  return { title: cfg.title, languages: cfg.languages, timezone: cfg.timezone, ...(cfg.publishOn ? { publish_on: cfg.publishOn } : {}), ...(cfg.admins?.length ? { admins: cfg.admins } : {}), ...years };
}

export function parseObject(text: string | null | undefined): Record<string, unknown> {
  try { const v = parse(text ?? '') as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}; } catch { return {}; }
}

/** The path of the rules file: the one the configuration names, next to the configuration file, or the usual one. */
export function rulesPath(configPath: string, rules: unknown): string {
  const dir = configPath.includes('/') ? configPath.slice(0, configPath.lastIndexOf('/') + 1) : '';
  const r = typeof rules === 'string' && rules.trim() ? rules.trim() : 'rules.yml';
  return /^\//.test(r) || /\.\./.test(r) ? `${dir}rules.yml` : `${dir}${r.replace(/^\.\//, '')}`;
}

export const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
