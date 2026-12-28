import { emptyEvents, type Person, type PersonEvents } from '@git-wrapped/core';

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
  out.impact = a.impact ?? b.impact ?? null;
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
      out.push({ person: { id: login.replace(/[^a-z0-9._-]/gi, '-'), name: opts.names?.get(k) ?? login, accounts: [{ platform, host, login }] }, events: ev, sources: [platform] });
    }
  }
  return out;
}
