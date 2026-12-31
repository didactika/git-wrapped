/**
 * Where the administration saves. A store reads the settings with a version, writes them only over that same version and keeps their
 * history. The one here is a private repository of its own on GitHub, written with a GitHub App installed only there.
 *
 * It also keeps the sealed credentials, apart from the settings and their history: restoring a revision never brings one back.
 */
import { CREDENTIALS_FOLDER, parseSealed } from '../../../../packages/core/src/sealed';
import { base64url, fromBase64 } from './base64';
import { appKey } from './github-app-key';
import { StoreError } from './store-error';
import type { GithubStoreOptions, SettingsStore, Snapshot, StoreStep } from './store.types';

const API = 'https://api.github.com';
const FILES = { settings: 'config/settings.yml', rules: 'config/rules.yml' } as const;
const SHA = /^[0-9a-f]{40}$/;
/** Inside “config”, the folder a build reads. */
const CREDENTIALS = `config/${CREDENTIALS_FOLDER}`;
/** Commits of credentials are not revisions of the settings. */
const CREDENTIAL_COMMIT = 'Credential: ';
const HISTORY = 50;
/** Times a commit is made again over a branch that has moved, enough for several saves at once. */
const ATTEMPTS = 6;

/** Installation tokens live an hour: one per App and repository is kept while the process lives. */
const tokens = new Map<string, { token: string; until: number }>();
export const forgetTokens = (): void => tokens.clear();

export function githubStore(o: GithubStoreOptions): SettingsStore {
  if (!/^[\w.-]+\/[\w.-]+$/.test(o.repository))
    throw new StoreError('the repository is not written as owner/name', 'repository');
  const now = o.now ?? Date.now;
  const repo = `${API}/repos/${o.repository}`;
  // Taken out of the options to call it on its own: Workers refuse their global fetch called as a method of another object.
  const { fetch: call } = o;

  const send = async (url: string, auth: string, method = 'GET', body?: unknown): Promise<Response> => {
    try {
      return await call(url, {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: `Bearer ${auth}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'git-wrapped-auth',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw new StoreError('GitHub cannot be reached', 'connect');
    }
  };
  const read = async <T>(res: Response, what: string, step: StoreStep): Promise<T> => {
    if (!res.ok) throw new StoreError(`${what} answered ${res.status}`, step);
    try {
      return (await res.json()) as T;
    } catch {
      throw new StoreError(`${what} answered something unreadable`, step);
    }
  };

  /** The signature of the App over `data`. A key that Web Crypto cannot read fails here. */
  async function sign(data: string): Promise<ArrayBuffer> {
    try {
      return await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await appKey(o.privateKey), new TextEncoder().encode(data));
    } catch (e) {
      throw e instanceof StoreError ? e : new StoreError('the private key of the App cannot be read', 'key');
    }
  }

  async function token(): Promise<string> {
    const at = `${o.appId}|${o.repository}`;
    const kept = tokens.get(at);
    if (kept && kept.until > now()) return kept.token;
    const seconds = Math.floor(now() / 1000);
    const enc = (v: unknown) => base64url(new TextEncoder().encode(JSON.stringify(v)));
    const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({ iat: seconds - 60, exp: seconds + 540, iss: o.appId })}`;
    const jwt = `${unsigned}.${base64url(await sign(unsigned))}`;
    const installation = await read<{ id?: number }>(
      await send(`${repo}/installation`, jwt),
      'the installation of the App',
      'app',
    );
    // Narrowed to this repository and to its contents, whatever else the installation could reach.
    const made = await read<{ token?: string }>(
      await send(`${API}/app/installations/${Number(installation.id)}/access_tokens`, jwt, 'POST', {
        repositories: [o.repository.split('/')[1]],
        permissions: { contents: 'write' },
      }),
      'the token of the App',
      'token',
    );
    if (!made.token) throw new StoreError('the token of the App answered without a token', 'token');
    tokens.set(at, { token: made.token, until: now() + 50 * 60_000 });
    return made.token;
  }

  async function branch(auth: string): Promise<{ name: string; head: string }> {
    const info = await read<{ default_branch?: string }>(await send(repo, auth), 'the repository', 'repository');
    const name = encodeURIComponent(info.default_branch ?? 'main');
    const ref = await read<{ object?: { sha?: string } }>(
      await send(`${repo}/git/ref/heads/${name}`, auth),
      'the branch',
      'repository',
    );
    return { name, head: ref.object?.sha ?? '' };
  }

  async function file(auth: string, path: string, at: string): Promise<{ sha: string; text: string } | null> {
    const res = await send(`${repo}/contents/${path}?ref=${at}`, auth);
    if (res.status === 404) return null;
    const data = await read<{ sha?: string; content?: string; encoding?: string }>(res, path, 'read');
    if (data.encoding !== 'base64' || typeof data.content !== 'string' || !data.sha)
      throw new StoreError(`${path} is not a file of a size that can be read`, 'read');
    return { sha: data.sha, text: new TextDecoder().decode(fromBase64(data.content)) };
  }

  /** The version is that of the two files, not of the commit: other files of the repository do not make a conflict. */
  async function snapshot(auth: string, at: string): Promise<Snapshot | null> {
    const [settings, rules] = await Promise.all([file(auth, FILES.settings, at), file(auth, FILES.rules, at)]);
    return (
      settings && {
        version: `${settings.sha}.${rules?.sha ?? '-'}`,
        settings: settings.text,
        rules: rules?.text ?? null,
      }
    );
  }

  /**
   * One commit that writes or removes one file, made again over the new head when the branch has moved. Git keeps in its history
   * what is replaced or removed: the ciphertext stays there, readable by nobody without the private key of the build.
   */
  async function change(path: string, content: string | null, message: string): Promise<void> {
    const auth = await token();
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const { name, head } = await branch(auth);
      if (content === null && !(await file(auth, path, head))) return;
      const commit = await read<{ tree?: { sha?: string } }>(
        await send(`${repo}/git/commits/${head}`, auth),
        'the commit',
        'read',
      );
      const entry = { path, mode: '100644', type: 'blob', ...(content === null ? { sha: null } : { content }) };
      const tree = await read<{ sha?: string }>(
        await send(`${repo}/git/trees`, auth, 'POST', { base_tree: commit.tree?.sha, tree: [entry] }),
        'the new tree',
        'write',
      );
      const made = await read<{ sha?: string }>(
        await send(`${repo}/git/commits`, auth, 'POST', { message, tree: tree.sha, parents: [head] }),
        'the new commit',
        'write',
      );
      const moved = await send(`${repo}/git/refs/heads/${name}`, auth, 'PATCH', { sha: made.sha, force: false });
      if (moved.status !== 422) {
        await read(moved, 'moving the branch', 'write');
        return;
      }
    }
    throw new StoreError('the branch keeps moving', 'write');
  }

  return {
    async credentials() {
      const auth = await token();
      const { head } = await branch(auth);
      const res = await send(`${repo}/contents/${CREDENTIALS}?ref=${head}`, auth);
      if (res.status === 404) return [];
      const entries = await read<{ name?: string }[]>(res, CREDENTIALS, 'read');
      const out = await Promise.all(
        entries.map(async ({ name = '' }) => {
          const of = /^([A-Za-z_][A-Za-z0-9_]*)\.json$/.exec(name)?.[1];
          const found = of && (await file(auth, `${CREDENTIALS}/${name}`, head));
          return of && found ? parseSealed(found.text, of) : undefined;
        }),
      );
      return out.filter((c) => c !== undefined).sort((a, b) => (a.name < b.name ? -1 : 1));
    },

    putCredential: (sealed, message) =>
      change(`${CREDENTIALS}/${sealed.name}.json`, `${JSON.stringify(sealed)}\n`, `${CREDENTIAL_COMMIT}${message}`),
    removeCredential: (name, message) => change(`${CREDENTIALS}/${name}.json`, null, `${CREDENTIAL_COMMIT}${message}`),

    async read(id) {
      if (id !== undefined && !SHA.test(id)) return null;
      const auth = await token();
      return snapshot(auth, id ?? (await branch(auth)).head);
    },

    async write(expected, next, message) {
      const auth = await token();
      // The branch may move between reading and writing (a change in another file): read again, a few times.
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const { name, head } = await branch(auth);
        const current = await snapshot(auth, head);
        if (!current || current.version !== expected) return 'conflict';
        const commit = await read<{ tree?: { sha?: string } }>(
          await send(`${repo}/git/commits/${head}`, auth),
          'the commit',
          'read',
        );
        const entry = (path: string, content: string | null) => ({
          path,
          mode: '100644',
          type: 'blob',
          ...(content === null ? { sha: null } : { content }),
        });
        const changed = [
          ...(next.settings === current.settings ? [] : [entry(FILES.settings, next.settings)]),
          ...(next.rules === current.rules ? [] : [entry(FILES.rules, next.rules)]),
        ];
        if (!changed.length) return current;
        const tree = await read<{ sha?: string }>(
          await send(`${repo}/git/trees`, auth, 'POST', { base_tree: commit.tree?.sha, tree: changed }),
          'the new tree',
          'write',
        );
        const made = await read<{ sha?: string }>(
          await send(`${repo}/git/commits`, auth, 'POST', { message, tree: tree.sha, parents: [head] }),
          'the new commit',
          'write',
        );
        const moved = await send(`${repo}/git/refs/heads/${name}`, auth, 'PATCH', { sha: made.sha, force: false });
        // 422: no longer a fast forward. Both files of one commit, or neither.
        if (moved.status === 422) continue;
        await read(moved, 'moving the branch', 'write');
        const written = await snapshot(auth, made.sha ?? '');
        if (!written) throw new StoreError('what was written cannot be read', 'write');
        return written;
      }
      return 'conflict';
    },

    async history() {
      const auth = await token();
      const { head } = await branch(auth);
      const commits = await read<{ sha: string; commit?: { message?: string; committer?: { date?: string } } }[]>(
        await send(`${repo}/commits?sha=${head}&path=config&per_page=100`, auth),
        'the history',
        'read',
      );
      return commits
        .filter((c) => !c.commit?.message?.startsWith(CREDENTIAL_COMMIT))
        .slice(0, HISTORY)
        .map((c) => ({
          id: c.sha,
          date: c.commit?.committer?.date ?? '',
          message: (c.commit?.message ?? '').split('\n')[0] ?? '',
        }));
    },
  };
}
