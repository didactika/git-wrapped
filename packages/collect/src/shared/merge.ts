import {
  accountKey,
  emptyEvents,
  isBotAccount,
  parseAccountKey,
  publicLogin,
  safeId,
  type Person,
  type PersonEvents,
} from '@git-wrapped/core';

/**
 * Account key: `github:login`, `gitlab:host:login`, `gitea:host:login`, `email:address`… Always in lower case.
 * The definition lives in `@git-wrapped/core` (platforms of one family share the key); it is re-exported here.
 */
export { accountKey };

export function mergeEvents(a: PersonEvents, b: PersonEvents): PersonEvents {
  const seen = new Set<string>();
  const out = emptyEvents();
  out.langsEstimated = !!(a.langsEstimated || b.langsEstimated);
  // A commit counts once per person; the first wins, so original repositories go before their forks.
  out.commits = [...a.commits, ...b.commits].filter((c) => !seen.has(c.sha) && !!seen.add(c.sha));
  out.pulls = [...a.pulls, ...b.pulls];
  out.reviews = [...a.reviews, ...b.reviews];
  out.issues = [...a.issues, ...b.issues];
  out.pipelines = [...a.pipelines, ...b.pipelines];
  out.ext = { ...(b.ext ?? {}), ...(a.ext ?? {}) };
  return out;
}

export interface Assembled {
  person: Person;
  events: PersonEvents;
  sources: string[];
}

/**
 * Joins the accounts of each person. With people_mode "all-contributors", the accounts not in
 * the list become automatic people with their user as identifier. Accounts are of any platform
 * of the catalogue and are recognised by user (and server), never by e-mail, except in a git without a platform, where the e-mail is all there is.
 */
export function assemblePeople(
  dataset: Map<string, PersonEvents>,
  people: Person[],
  opts: {
    mode: 'all-contributors' | 'list';
    exclude: string[];
    names?: Map<string, string>;
    onBot?: (account: string) => void;
  },
): Assembled[] {
  const used = new Set<string>();
  const out: Assembled[] = [];
  const taken = new Set<string>(people.map((p) => p.id.toLowerCase()));
  const excluded = new Set(opts.exclude.map((x) => x.toLowerCase()));
  // On any platform. For an account that is an e-mail address the published part counts too, which is the one the administration offers.
  const isExcluded = (login: string): boolean =>
    excluded.has(login.toLowerCase()) || excluded.has(publicLogin(login).toLowerCase());
  for (const p of people) {
    let ev = emptyEvents();
    const sources: string[] = [];
    const keys = [
      ...p.accounts.map((a) => accountKey(a.platform, a.login, a.host)),
      ...(p.aliases ?? []).map((x) => x.toLowerCase()),
    ];
    if (p.accounts.some((a) => isExcluded(a.login))) {
      keys.forEach((k) => used.add(k));
      continue;
    }
    for (const k of keys) {
      const got = dataset.get(k);
      if (got) {
        ev = mergeEvents(ev, got);
        sources.push(sourceOfKey(k));
        used.add(k);
      }
    }
    out.push({ person: p, events: ev, sources: [...new Set(sources)] });
  }
  if (opts.mode === 'all-contributors') {
    for (const [k, ev] of dataset) {
      if (used.has(k)) continue;
      const acc = parseAccountKey(k);
      // A Bitbucket account_id says nothing: automation is recognised by its name.
      const botName = acc.platform === 'bitbucket' ? opts.names?.get(k) : undefined;
      if (isExcluded(acc.login)) continue;
      if (
        isBotAccount(acc.platform === 'email' ? 'git' : acc.platform, acc.login.split('@')[0] ?? acc.login) ||
        (botName && isBotAccount(acc.platform, botName))
      ) {
        opts.onBot?.(botName ?? k);
        continue;
      }
      if (!ev.commits.length && !ev.pulls.length) continue; // only reviews: usually an application
      const platform = acc.platform === 'email' ? 'git' : acc.platform;
      // An account that is only an e-mail address does not publish it: the local part is shown.
      const shown = publicLogin(acc.login) || 'user';
      out.push({
        person: {
          id: uniqueId(shown, taken),
          name: publicLogin(opts.names?.get(k) ?? shown),
          accounts: [{ platform, ...(acc.host ? { host: acc.host } : {}), login: shown }],
        },
        events: ev,
        sources: [platform],
      });
    }
  }
  return out;
}

/** Platform of a key (`email` counts as `git`). */
const sourceOfKey = (k: string): string => {
  const p = parseAccountKey(k).platform;
  return p === 'email' ? 'git' : p;
};

/** Safe identifier (file name and URL), unique among the people already assigned. */
function uniqueId(login: string, taken: Set<string>): string {
  const base = safeId(login);
  let id = base;
  for (let n = 2; taken.has(id.toLowerCase()); n++) id = `${base.slice(0, 60)}-${n}`;
  taken.add(id.toLowerCase());
  return id;
}
