/** A repository of GitHub in memory: what the store of settings calls, and nothing else. */
import { createHash, generateKeyPairSync } from 'node:crypto';

export const appKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });
export const PKCS1 = appKeys.privateKey.export({ type: 'pkcs1', format: 'pem' }).toString();
export const PKCS8 = appKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

const sha = (s: string) => createHash('sha1').update(s).digest('hex');
type Files = Record<string, string>;
interface Commit {
  sha: string;
  message: string;
  files: Files;
  parent?: string;
}

/**
 * A fetch as strict as that of Workers: called as a method of an object it throws, which Node would let pass. Every test of the
 * store of GitHub goes through it.
 */
export function strictFetch(
  answer: (input: string | URL | Request, init?: RequestInit) => Response | Promise<Response>,
) {
  return async function (this: unknown, input: string | URL | Request, init?: RequestInit): Promise<Response> {
    if (this !== undefined && this !== globalThis)
      throw new TypeError('Illegal invocation: function called with incorrect this reference');
    return answer(input, init);
  };
}

export function fakeRepository(initial: Files, repository = 'team/settings') {
  const commits = new Map<string, Commit>();
  const trees = new Map<string, Files>();
  const calls: { method: string; path: string; body?: Record<string, unknown>; auth: string }[] = [];
  const commit = (message: string, files: Files, parent?: string): Commit => {
    const c = { sha: sha(`${commits.size}|${message}`), message, files, parent };
    commits.set(c.sha, c);
    return c;
  };
  let head = commit('first', initial).sha;
  const hooks: { beforeMove?: () => void } = {};
  const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
  const at = `/repos/${repository}`;

  const handle = (url: URL, init: RequestInit = {}): Response => {
    const method = init.method ?? 'GET';
    const path = url.pathname;
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
    const auth = String((init.headers as Record<string, string>).Authorization ?? '');
    calls.push({ method, path, body, auth });
    if (path === `${at}/installation`) return reply({ id: 7 });
    if (path === '/app/installations/7/access_tokens') return reply({ token: 'installation-token' }, 201);
    if (auth !== 'Bearer installation-token') return reply({}, 401);
    if (path === at) return reply({ default_branch: 'main' });
    if (path === `${at}/git/ref/heads/main`) return reply({ object: { sha: head } });
    if (path.startsWith(`${at}/contents/`)) {
      const files = commits.get(url.searchParams.get('ref') ?? '')?.files ?? {};
      const wanted = path.slice(`${at}/contents/`.length);
      const text = files[wanted];
      const inside = Object.keys(files).filter((p) => p.startsWith(`${wanted}/`));
      if (text === undefined && inside.length)
        return reply(inside.map((p) => ({ name: p.slice(wanted.length + 1), type: 'file' })));
      return text === undefined
        ? reply({}, 404)
        : reply({ sha: sha(text), encoding: 'base64', content: Buffer.from(text).toString('base64') });
    }
    if (path.startsWith(`${at}/git/commits/`)) {
      const c = commits.get(path.split('/').pop() as string) as Commit;
      trees.set(`tree-${c.sha}`, c.files);
      return reply({ tree: { sha: `tree-${c.sha}` } });
    }
    if (path === `${at}/git/trees`) {
      const files = { ...trees.get(String(body?.base_tree)) };
      for (const e of body?.tree as { path: string; content?: string; sha?: null }[]) {
        if (e.sha === null) delete files[e.path];
        else files[e.path] = e.content as string;
      }
      const id = sha(JSON.stringify(files));
      trees.set(id, files);
      return reply({ sha: id }, 201);
    }
    if (path === `${at}/git/commits`)
      return reply(
        {
          sha: commit(String(body?.message), trees.get(String(body?.tree)) as Files, (body?.parents as string[])[0])
            .sha,
        },
        201,
      );
    if (path === `${at}/git/refs/heads/main` && method === 'PATCH') {
      hooks.beforeMove?.();
      if (commits.get(String(body?.sha))?.parent !== head || body?.force !== false) return reply({}, 422);
      head = String(body?.sha);
      return reply({});
    }
    if (path === `${at}/commits`) {
      const list: unknown[] = [];
      for (let c = commits.get(url.searchParams.get('sha') ?? ''); c; c = c.parent ? commits.get(c.parent) : undefined)
        list.push({ sha: c.sha, commit: { message: c.message, committer: { date: '2026-12-29T10:00:00Z' } } });
      return reply(list);
    }
    return reply({}, 404);
  };

  return {
    handle,
    calls,
    hooks,
    files: () => (commits.get(head) as Commit).files,
    message: () => (commits.get(head) as Commit).message,
    head: () => head,
    /** A commit made by someone else. */
    push: (files: Files, message = 'elsewhere') => {
      head = commit(message, { ...(commits.get(head) as Commit).files, ...files }, head).sha;
    },
  };
}
