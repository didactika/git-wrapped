import { emptyEvents, safeId, type Person, type PersonEvents } from '@git-wrapped/core';

/** Clave de cuenta: github:login, gitlab:host:login o email:correo. Siempre en minúsculas. */
export const accountKey = (platform: string, login: string, host?: string): string =>
  (platform === 'gitlab' ? `gitlab:${host ?? 'gitlab.com'}:${login}` : `${platform}:${login}`).toLowerCase();

export function mergeEvents(a: PersonEvents, b: PersonEvents): PersonEvents {
  const seen = new Set(a.commits.map((c) => c.sha));
  const out = emptyEvents();
  out.langsEstimated = !!(a.langsEstimated || b.langsEstimated);
  out.commits = [...a.commits, ...b.commits.filter((c) => !seen.has(c.sha))];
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
 * en la lista se convierten en personas automáticas con su usuario como identificador.
 */
export function assemblePeople(
  dataset: Map<string, PersonEvents>,
  people: Person[],
  opts: { mode: 'all-contributors' | 'list'; exclude: string[]; names?: Map<string, string> },
): Assembled[] {
  const used = new Set<string>();
  const out: Assembled[] = [];
  const taken = new Set<string>(people.map((p) => p.id.toLowerCase()));
  const excluded = new Set(opts.exclude.map((x) => x.toLowerCase()));
  for (const p of people) {
    let ev = emptyEvents();
    const sources: string[] = [];
    const keys = [...p.accounts.map((a) => accountKey(a.platform, a.login, a.host)), ...(p.aliases ?? []).map((x) => x.toLowerCase())];
    if (p.accounts.some((a) => excluded.has(a.login.toLowerCase()))) { keys.forEach((k) => used.add(k)); continue; }
    for (const k of keys) {
      const got = dataset.get(k);
      if (got) { ev = mergeEvents(ev, got); sources.push(k.split(':')[0] as string); used.add(k); }
    }
    out.push({ person: p, events: ev, sources: [...new Set(sources)] });
  }
  if (opts.mode === 'all-contributors') {
    for (const [k, ev] of dataset) {
      if (used.has(k)) continue;
      const login = k.split(':').pop() as string;
      if (excluded.has(login) || /\[bot\]$|^bot-|dependabot|github-actions|copilot|advanced-security|renovate|jules/i.test(login)) continue;
      if (!ev.commits.length && !ev.pulls.length) continue; // solo revisa: suele ser una aplicación
      const platform = (k.split(':')[0] ?? 'git') as 'github' | 'gitlab' | 'git';
      const host = platform === 'gitlab' ? k.split(':')[1] : undefined;
      // Una cuenta que solo es un correo no publica el correo: se muestra la parte local.
      const shown = login.includes('@') ? (login.split('@')[0] || 'user') : login;
      out.push({ person: { id: uniqueId(shown, taken), name: opts.names?.get(k) ?? shown, accounts: [{ platform, host, login: shown }] }, events: ev, sources: [platform] });
    }
  }
  return out;
}

/** Identificador seguro (nombre de archivo y URL) y único entre las personas ya asignadas. */
function uniqueId(login: string, taken: Set<string>): string {
  const base = safeId(login);
  let id = base;
  for (let n = 2; taken.has(id.toLowerCase()); n++) id = `${base.slice(0, 60)}-${n}`;
  taken.add(id.toLowerCase());
  return id;
}
