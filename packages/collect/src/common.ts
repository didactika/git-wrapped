import { LANGUAGE_BY_EXT, accountKey, emptyEvents, isLoopbackHost, trimSlashes, type PersonEvents } from '@git-wrapped/core';
import { HttpError, request, waiting, type Fetch, type RequestOptions } from './http';
import { mergeEvents } from './merge';

export type Progress = (msg: string) => void;

/** Algo que no se ha podido leer, sin que impida publicar: se resume al final de la recolección. */
export interface Notice {
  /** La fuente, por ejemplo «GitHub acme». */
  source: string;
  /** El repositorio o proyecto, cuando el aviso es de uno. */
  repo?: string;
  /** Qué se estaba leyendo: «commits», «incidencias»… */
  step: string;
  reason: string;
}
export type Warn = (n: Notice) => void;

/** Un fallo que detiene la recolección: nombra el repositorio y lo que se estaba leyendo. */
export class CollectError extends Error {}

/** Respuestas que significan «en este repositorio no hay o no se permite» (función desactivada o sin permiso). */
export const UNAVAILABLE = [403, 404, 410, 451, 501];

export interface Step { source: string; repo?: string; step: string; warn?: Warn }

/**
 * Lee un recurso. Sin `fallback` es imprescindible: cualquier fallo detiene la recolección. Con él, las respuestas de
 * `statuses` (nunca un límite de uso ni un error del servidor o de red) dejan un aviso y devuelven `fallback`.
 */
export async function attempt<T>(at: Step, run: () => Promise<T>): Promise<T>;
export async function attempt<T, F>(at: Step, run: () => Promise<T>, fallback: F, statuses?: number[], denied?: () => void): Promise<T | F>;
export async function attempt<T, F>(at: Step, run: () => Promise<T>, fallback?: F, statuses: number[] = UNAVAILABLE, denied?: () => void): Promise<T | F> {
  try { return await run(); } catch (e) {
    if (e instanceof CollectError) throw e;
    if (fallback !== undefined && e instanceof HttpError && !e.limited && statuses.includes(e.status)) {
      at.warn?.({ source: at.source, ...(at.repo ? { repo: at.repo } : {}), step: at.step, reason: `vacío, desactivado o sin permiso (HTTP ${e.status})` });
      if (e.status === 401 || e.status === 403) denied?.();
      return fallback;
    }
    throw new CollectError(`No se pudo leer «${at.step}» de ${at.repo ? `${at.repo} (${at.source})` : at.source}: ${(e as Error).message}. No se publica un Wrapped incompleto.`, { cause: e });
  }
}

/** Si ningún repositorio deja leer sus commits, no es cosa de un repositorio sino de la credencial. */
export function assertReadable(source: string, denied: number, total: number): void {
  if (total && denied >= total) throw new CollectError(`${source}: la credencial no permite leer los commits de ninguno de los ${total} repositorios. Revisa los permisos de la credencial.`);
}

/** Aviso de que un límite propio ha dejado datos sin leer. */
export const limitNotice = (at: Step, what: string): (() => void) => () =>
  at.warn?.({ source: at.source, ...(at.repo ? { repo: at.repo } : {}), step: at.step, reason: `se alcanzó el límite de ${what}: queda sin leer lo que pasa de él` });

/** Máximo de repositorios por fuente cuando no se dice otro. */
export const MAX_REPOS = 5000;
/** Repositorios que se leen a la vez. */
export const CONCURRENCY = 4;

/** Recorta la lista de repositorios al máximo y, si sobra alguno, los nombra. */
export function capRepos<T>(repos: T[], max: number, name: (r: T) => string, at: Step): T[] {
  if (repos.length > max) {
    const left = repos.slice(max).map(name);
    at.warn?.({ source: at.source, step: 'repositorios', reason: `solo se leen ${max}; quedan fuera ${left.length}: ${left.slice(0, 10).join(', ')}${left.length > 10 ? '…' : ''}` });
  }
  return repos.slice(0, max);
}

/** Orden fijo, con los repositorios originales antes que sus bifurcaciones: un commit repetido se cuenta en el original. */
export function upstreamFirst<T>(repos: T[], isFork: (r: T) => boolean, name: (r: T) => string): T[] {
  return [...repos].sort((a, b) => Number(isFork(a)) - Number(isFork(b)) || (name(a) < name(b) ? -1 : name(a) > name(b) ? 1 : 0));
}

/** Como `Promise.all` sobre `items`, con `limit` a la vez y el resultado en el orden de entrada. Ante un fallo no empieza más. */
export async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  let failed: { error: unknown } | undefined;
  const worker = async (): Promise<void> => {
    while (!failed && next < items.length) {
      const i = next++;
      try { out[i] = await fn(items[i] as T, i); } catch (error) { failed ??= { error }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  if (failed) throw failed.error;
  return out;
}

/** Lo que cualquier colector recibe de la configuración general. */
export interface CollectContext extends RequestOptions {
  visibility: 'public' | 'all';
  /** Solo eventos desde esta fecha ISO (cuando `history: period`). */
  since?: string;
  /** Correo o nombre en minúsculas → usuario, a partir de `people` (plataformas cuyos commits no llevan usuario). */
  aliases?: Map<string, string>;
  env: Record<string, string | undefined>;
  onProgress?: Progress;
  maxRepos?: number;
  /** Recibe lo que no se ha podido leer. */
  warn?: Warn;
  fetch?: Fetch;
}

/** Resultado normalizado de una fuente: eventos por clave de cuenta, nombres visibles y autores sin cuenta. */
export interface CollectResult {
  events: Map<string, PersonEvents>;
  names: Map<string, string>;
  unmatched: Map<string, number>;
}

export const emptyResult = (): CollectResult => ({ events: new Map(), names: new Map(), unmatched: new Map() });

/** Reparte los eventos por cuenta de una plataforma. */
export class Sink {
  readonly events = new Map<string, PersonEvents>();
  readonly names = new Map<string, string>();
  readonly unmatched = new Map<string, number>();
  constructor(private platform: string, private host: string | undefined, private estimated: boolean) {}
  key(login: string): string { return accountKey(this.platform, login, this.host); }
  get(login: string): PersonEvents {
    const k = this.key(login);
    let p = this.events.get(k);
    if (!p) { p = emptyEvents(); if (this.estimated) p.langsEstimated = true; this.events.set(k, p); }
    return p;
  }
  name(login: string, display?: string | null): void {
    const d = display?.trim();
    if (d && d !== login) this.names.set(this.key(login), d);
  }
  miss(who: string): void { this.unmatched.set(who, (this.unmatched.get(who) ?? 0) + 1); }
  /** Añade lo leído en un repositorio; un commit que ya estaba (misma cuenta y sha) no se repite. */
  absorb(part: Sink): void {
    for (const [k, v] of part.events) this.events.set(k, mergeEvents(this.events.get(k) ?? emptyEvents(), v));
    for (const [k, v] of part.names) this.names.set(k, v);
    for (const [k, n] of part.unmatched) this.unmatched.set(k, (this.unmatched.get(k) ?? 0) + n);
  }
  part(): Sink { return new Sink(this.platform, this.host, this.estimated); }
  result(): CollectResult { return { events: this.events, names: this.names, unmatched: this.unmatched }; }
}

/** Reparto de bytes por lenguaje a proporciones que suman 1. */
export function shareOf(langs: Record<string, number>): Record<string, number> {
  const total = Object.values(langs).reduce((t, v) => t + v, 0);
  const out: Record<string, number> = {};
  if (!total) return out;
  for (const [k, v] of Object.entries(langs)) out[k] = v / total;
  return out;
}

/** Lenguaje de un archivo según su extensión, o `undefined`. */
export function languageOfPath(path: string): string | undefined {
  const base = path.split('/').pop() ?? path;
  const ext = base.includes('.') ? (base.split('.').pop() ?? '').toLowerCase() : '';
  return LANGUAGE_BY_EXT[ext];
}

/** Líneas añadidas por lenguaje, exactas, a partir de las líneas añadidas de cada archivo. */
export function langsFromFiles(files: { path: string; additions: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const f of files) {
    const lang = languageOfPath(f.path);
    if (lang && f.additions > 0) out[lang] = (out[lang] ?? 0) + f.additions;
  }
  return out;
}

/** Reparte las líneas añadidas de un commit entre los lenguajes de sus archivos (estimación cuando no hay líneas por archivo). */
export function langsFromPaths(paths: string[], additions: number): Record<string, number> {
  const langs = paths.map(languageOfPath).filter((l): l is string => !!l);
  const out: Record<string, number> = {};
  if (!langs.length || !additions) return out;
  const each = additions / langs.length;
  for (const l of langs) out[l] = (out[l] ?? 0) + each;
  for (const k of Object.keys(out)) out[k] = Math.round(out[k] as number);
  return out;
}

/** Líneas añadidas y borradas de un diff unificado, por archivo. */
export function parseUnifiedDiff(diff: string): { path: string; additions: number; deletions: number }[] {
  const out: { path: string; additions: number; deletions: number }[] = [];
  let cur: { path: string; additions: number; deletions: number } | null = null;
  let inHunk = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      const at = line.indexOf(' b/', 11);
      cur = { path: at < 0 ? line.slice(11) : line.slice(at + 3), additions: 0, deletions: 0 };
      out.push(cur);
      inHunk = false;
    } else if (line.startsWith('@@')) inHunk = true;
    else if (cur && inHunk) {
      if (line.startsWith('+')) cur.additions++;
      else if (line.startsWith('-')) cur.deletions++;
    }
  }
  return out;
}

export interface ClientOptions extends RequestOptions {
  /** Dirección base de la API, por ejemplo `https://git.example.com/api/v1`. */
  base: string;
  headers: Record<string, string>;
  fetch?: Fetch;
}

/** Comprueba que una dirección absoluta que viene de una respuesta (paginación) es del mismo origen que la API. */
export function sameOrigin(base: string, candidate: string): boolean {
  try { return new URL(candidate, base).origin === new URL(base).origin; } catch { return false; }
}

/** Dirección `http` solo en servidores locales: ningún token viaja sin cifrar por una red. */
export function assertSecureBase(base: string): void {
  const u = new URL(base);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && isLoopbackHost(u.host))) throw new Error(`Solo se admite https (http únicamente en localhost): ${u.origin}`);
}

/** Cliente de una API JSON con reintentos, redirecciones solo al mismo origen y paginación que no sale de la API. */
export class ApiClient {
  private f: Fetch;
  private ro: RequestOptions;
  readonly base: string;
  constructor(private o: ClientOptions) {
    assertSecureBase(o.base);
    this.base = trimSlashes(o.base);
    this.f = o.fetch ?? fetch;
    this.ro = waiting(o);
  }
  /** Dirección absoluta de una ruta de la API. Una dirección completa solo vale si es del mismo origen. */
  url(path: string): string {
    if (/^https?:\/\//i.test(path)) {
      if (!sameOrigin(this.base, path)) throw new Error(`La API devolvió una dirección de otro servidor (${new URL(path).origin}); no se sigue.`);
      return path;
    }
    return `${this.base}${path.startsWith('/') ? '' : '/'}${path}`;
  }
  headers(extra: Record<string, string> = {}): Record<string, string> { return { 'User-Agent': 'git-wrapped', ...this.o.headers, ...extra }; }
  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    return request(this.f, this.url(path), { ...init, headers: this.headers(init.headers as Record<string, string> | undefined) }, 3, this.ro);
  }
  async json<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetch(path, init);
    try { return (await res.json()) as T; } catch { throw new Error(`Respuesta no válida (no es JSON) de ${new URL(this.url(path)).origin}${new URL(this.url(path)).pathname}`); }
  }
  post<T>(path: string, body: unknown): Promise<T> {
    return this.json<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
}

/** Dirección `rel="next"` de una cabecera `Link`, o `null`. */
export function nextLink(res: Response): string | null {
  const h = res.headers.get('link');
  if (!h) return null;
  for (const part of h.split(',')) {
    const m = /<([^>]+)>\s*;\s*rel="?next"?/.exec(part);
    if (m) return m[1] as string;
  }
  return null;
}

/**
 * Quita los repetidos de una lista paginada: si algo cambia mientras se pagina por fecha o por número de página, puede salir en
 * dos páginas. Gana la última lectura y se conserva el orden de la primera. Sin clave, un elemento no se compara.
 */
export function unique<T>(items: readonly T[], key: (item: T) => string | number | undefined): T[] {
  const seen = new Map<unknown, T>();
  for (const item of items) seen.set(key(item) ?? item, item);
  return [...seen.values()];
}

/** ISO 8601 a milisegundos para comparar fechas con y sin zona horaria. */
export const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN);

/** Verdadero si la fecha cae antes del límite `since`. */
export const before = (date: string | null | undefined, since?: string): boolean => !!since && !!date && ms(date) < ms(since);

export const iso = (v: string | number | Date | null | undefined): string => (v === null || v === undefined ? '' : new Date(v).toISOString());

/** Valor de la cabecera `Authorization: Basic` (UTF-8, sin Buffer: sirve en Node y en el navegador). */
export function basicAuth(user: string, secret: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(`${user}:${secret}`)) bin += String.fromCharCode(b);
  return `Basic ${btoa(bin)}`;
}
