import { accountKey, emptyEvents, isBotAccount, parseAccountKey, publicLogin, safeId, type Person, type PersonEvents } from '@git-wrapped/core';

/**
 * Clave de cuenta: `github:login`, `gitlab:host:login`, `gitea:host:login`, `email:correo`… Siempre en minúsculas.
 * La definición vive en `@git-wrapped/core` (comparten clave las plataformas de una misma familia); aquí se reexporta.
 */
export { accountKey };

export function mergeEvents(a: PersonEvents, b: PersonEvents): PersonEvents {
  const seen = new Set<string>();
  const out = emptyEvents();
  out.langsEstimated = !!(a.langsEstimated || b.langsEstimated);
  // Un commit se cuenta una vez por persona; gana el primero, así que los repositorios originales van delante de sus bifurcaciones.
  out.commits = [...a.commits, ...b.commits].filter((c) => !seen.has(c.sha) && !!seen.add(c.sha));
  out.pulls = [...a.pulls, ...b.pulls];
  out.reviews = [...a.reviews, ...b.reviews];
  out.issues = [...a.issues, ...b.issues];
  out.pipelines = [...a.pipelines, ...b.pipelines];
  out.ext = { ...(b.ext ?? {}), ...(a.ext ?? {}) };
  return out;
}

export interface Assembled { person: Person; events: PersonEvents; sources: string[] }

/**
 * Une las cuentas de cada persona. Con people_mode "all-contributors", las cuentas que no están
 * en la lista se convierten en personas automáticas con su usuario como identificador. Las cuentas son de cualquier plataforma
 * del catálogo y se reconocen por usuario (y servidor), nunca por correo, salvo en un git sin plataforma, donde el correo es lo único que hay.
 */
export function assemblePeople(
  dataset: Map<string, PersonEvents>,
  people: Person[],
  opts: { mode: 'all-contributors' | 'list'; exclude: string[]; names?: Map<string, string>; onBot?: (account: string) => void },
): Assembled[] {
  const used = new Set<string>();
  const out: Assembled[] = [];
  const taken = new Set<string>(people.map((p) => p.id.toLowerCase()));
  const excluded = new Set(opts.exclude.map((x) => x.toLowerCase()));
  // En cualquier plataforma. De una cuenta que es un correo también vale la parte que se publica, que es la que ofrece la administración.
  const isExcluded = (login: string): boolean => excluded.has(login.toLowerCase()) || excluded.has(publicLogin(login).toLowerCase());
  for (const p of people) {
    let ev = emptyEvents();
    const sources: string[] = [];
    const keys = [...p.accounts.map((a) => accountKey(a.platform, a.login, a.host)), ...(p.aliases ?? []).map((x) => x.toLowerCase())];
    if (p.accounts.some((a) => isExcluded(a.login))) { keys.forEach((k) => used.add(k)); continue; }
    for (const k of keys) {
      const got = dataset.get(k);
      if (got) { ev = mergeEvents(ev, got); sources.push(sourceOfKey(k)); used.add(k); }
    }
    out.push({ person: p, events: ev, sources: [...new Set(sources)] });
  }
  if (opts.mode === 'all-contributors') {
    for (const [k, ev] of dataset) {
      if (used.has(k)) continue;
      const acc = parseAccountKey(k);
      // Un account_id de Bitbucket no dice nada: la automatización se reconoce por su nombre.
      const botName = acc.platform === 'bitbucket' ? opts.names?.get(k) : undefined;
      if (isExcluded(acc.login)) continue;
      if (isBotAccount(acc.platform === 'email' ? 'git' : acc.platform, acc.login.split('@')[0] ?? acc.login) || (botName && isBotAccount(acc.platform, botName))) { opts.onBot?.(botName ?? k); continue; }
      if (!ev.commits.length && !ev.pulls.length) continue; // solo revisa: suele ser una aplicación
      const platform = acc.platform === 'email' ? 'git' : acc.platform;
      // Una cuenta que solo es un correo no publica el correo: se muestra la parte local.
      const shown = publicLogin(acc.login) || 'user';
      out.push({ person: { id: uniqueId(shown, taken), name: publicLogin(opts.names?.get(k) ?? shown), accounts: [{ platform, ...(acc.host ? { host: acc.host } : {}), login: shown }] }, events: ev, sources: [platform] });
    }
  }
  return out;
}

/** Plataforma de una clave (`email` se cuenta como `git`). */
const sourceOfKey = (k: string): string => { const p = parseAccountKey(k).platform; return p === 'email' ? 'git' : p; };

/** Identificador seguro (nombre de archivo y URL) y único entre las personas ya asignadas. */
function uniqueId(login: string, taken: Set<string>): string {
  const base = safeId(login);
  let id = base;
  for (let n = 2; taken.has(id.toLowerCase()); n++) id = `${base.slice(0, 60)}-${n}`;
  taken.add(id.toLowerCase());
  return id;
}
