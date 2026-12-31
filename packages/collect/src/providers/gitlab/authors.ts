import type { GitLabMember } from './client';

export type Attribution = { login: string } | { login: null; ambiguous?: string[] };

/**
 * Assigns the author of a commit (name and e-mail) to a user, only with unambiguous data and in this order: configured e-mail
 * alias, `noreply` address of the instance itself, e-mail of a member, configured name alias and, last,
 * the name or user of a single member. Never by the local part of another e-mail.
 */
export function gitlabResolver(
  host: string,
  members: GitLabMember[],
  aliases?: Map<string, string>,
): (name: string, email: string) => Attribution {
  const domain = host.split(':')[0]!.toLowerCase();
  const byEmail = new Map<string, Set<string>>();
  const byName = new Map<string, Set<string>>();
  const put = (map: Map<string, Set<string>>, key: string | undefined, login: string) => {
    const k = key?.trim().toLowerCase();
    if (k) map.set(k, (map.get(k) ?? new Set()).add(login));
  };
  for (const m of members) {
    put(byEmail, m.email, m.username);
    put(byEmail, m.public_email, m.username);
    put(byName, m.name, m.username);
    put(byName, m.username, m.username);
  }
  const only = (s: Set<string> | undefined): string | null => (s?.size === 1 ? [...s][0]! : null);
  return (name, email) => {
    const mail = email.trim().toLowerCase();
    const at = mail.lastIndexOf('@');
    const noreply = mail.slice(at + 1) === `users.noreply.${domain}` ? mail.slice(0, at).replace(/^\d+-/, '') : '';
    const login =
      aliases?.get(mail) ?? (noreply || null) ?? only(byEmail.get(mail)) ?? aliases?.get(name.trim().toLowerCase());
    if (login) return { login };
    const named = byName.get(name.trim().toLowerCase());
    const one = only(named);
    if (one) return { login: one };
    return named ? { login: null, ambiguous: [...named].sort() } : { login: null };
  };
}
