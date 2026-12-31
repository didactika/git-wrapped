import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  isLoopbackHost,
  originOf,
  redact,
  repoAllowed,
  trimSlashes,
  type RepoFilter,
  type SourceOf,
} from '@git-wrapped/core';
import { ApiClient, basicAuth } from '../shared/api-client';
import { MAX_REPOS, attempt, capRepos, emptyResult, upstreamFirst } from '../shared/common';
import type { CollectContext, CollectResult, Step } from '../shared/common.types';
import { collectLocalGit } from './git';
import { waiting } from '../shared/http';
import { mergeEvents } from '../shared/merge';

const run = promisify(execFile);

export interface CloneAuth {
  /** User and token for https: sent in a header, never in the address. */
  token?: string;
  tokenUser?: string;
  /** Private deploy key (ssh) and known_hosts line of the server. */
  sshKey?: string;
  knownHosts?: string;
}

export interface CloneOptions {
  url: string;
  name: string;
  branch?: string;
  depth?: number;
  since?: string;
  /** `all` clones and reads every branch. Without it, only the default (or given) one. */
  branches?: 'all' | 'default';
  auth?: CloneAuth;
  /** Allows http and git on local servers (tests). */
  insecure?: boolean;
  /** Directory where the temporary folder is created. By default, the system one. */
  tmpRoot?: string;
  /** Longest the clone may take, in milliseconds. */
  timeoutMs?: number;
}

const ssh = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;

/** Minimal closed environment for git: nothing from the system or user configuration or from the process variables. */
export function cleanGitEnv(
  home: string,
  o: { insecure?: boolean; url?: string; auth?: CloneAuth; extra?: Record<string, string> } = {},
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
    HOME: home,
    LANG: 'C',
    LC_ALL: 'C',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: devNull,
    GIT_TERMINAL_PROMPT: '0',
    GIT_ASKPASS: 'true',
    SSH_ASKPASS: 'true',
    GIT_OPTIONAL_LOCKS: '0',
    GIT_ALLOW_PROTOCOL: o.insecure ? 'https:ssh:http:git' : 'https:ssh',
    GIT_NO_LAZY_FETCH: '1',
    ...o.extra,
  };
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  if (o.auth?.token && o.url && /^https?:/i.test(o.url)) {
    const origin = new URL(o.url).origin;
    env.GIT_CONFIG_COUNT = '1';
    env.GIT_CONFIG_KEY_0 = `http.${origin}/.extraHeader`;
    env.GIT_CONFIG_VALUE_0 = `Authorization: ${basicAuth(o.auth.tokenUser ?? 'x-access-token', o.auth.token)}`;
  }
  return env;
}

/** Name of the repository from its address: `https://h/g/app.git` becomes `app`. */
export function repoNameOf(url: string): string {
  const end = url.search(/[?#]/);
  const clean = trimSlashes(end < 0 ? url : url.slice(0, end)).replace(/\.git$/, '');
  return clean.split(/[/:]/).pop() || 'repo';
}

/**
 * Clones a repository into a temporary folder, reads it with `git log` and deletes the folder, whatever happens.
 * The clone is bare (no working files), without templates, hooks, submodules or redirects, with the allowed protocols only
 * and reading no system or user configuration. The token travels in an environment header, not on the command line.
 */
export async function collectGitRemote(o: CloneOptions): Promise<{
  events: Awaited<ReturnType<typeof collectLocalGit>>['events'];
  names: Awaited<ReturnType<typeof collectLocalGit>>['names'];
}> {
  const root = await mkdtemp(join(o.tmpRoot ?? tmpdir(), 'gw-clone-'));
  const secrets = [o.auth?.token, o.auth?.sshKey];
  try {
    const home = join(root, 'home');
    await mkdir(home, { mode: 0o700 });
    const dest = join(root, 'repo.git');
    const extra: Record<string, string> = {};
    if (o.auth?.sshKey) {
      if (!o.auth.knownHosts)
        throw new Error(
          'With ssh, known_hosts_env is required: the known_hosts line of the server, to check its identity.',
        );
      const keyFile = join(root, 'key');
      const kh = join(root, 'known_hosts');
      const pem = o.auth.sshKey.includes('\n') ? o.auth.sshKey : o.auth.sshKey.replace(/\\n/g, '\n');
      await writeFile(keyFile, pem.endsWith('\n') ? pem : `${pem}\n`, { mode: 0o600 });
      await writeFile(kh, `${o.auth.knownHosts}\n`, { mode: 0o600 });
      extra.GIT_SSH_COMMAND = `ssh -F ${ssh(devNull)} -i ${ssh(keyFile)} -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=${ssh(kh)} -o ProxyCommand=none -o PermitLocalCommand=no`;
      extra.GIT_SSH_VARIANT = 'ssh';
    }
    // Without a key of its own, ssh asks nothing either and accepts no unknown servers.
    else extra.GIT_SSH_COMMAND = 'ssh -o BatchMode=yes -o StrictHostKeyChecking=yes';
    const env = cleanGitEnv(home, { insecure: o.insecure, url: o.url, auth: o.auth, extra });
    const shallow = o.depth ? ['--depth', String(o.depth)] : o.since ? [`--shallow-since=${o.since}`] : [];
    const args = [
      '-c',
      `core.hooksPath=${devNull}`,
      '-c',
      'protocol.file.allow=never',
      '-c',
      'protocol.ext.allow=never',
      '-c',
      'http.followRedirects=false',
      '-c',
      'core.fsmonitor=false',
      '-c',
      'core.symlinks=false',
      '-c',
      'submodule.recurse=false',
      'clone',
      '--bare',
      '--quiet',
      '--no-tags',
      o.branches === 'all' ? '--no-single-branch' : '--single-branch',
      '--template=',
      ...(o.branch ? ['--branch', o.branch] : []),
      ...shallow,
      '--',
      o.url,
      dest,
    ];
    try {
      await run('git', args, { env, timeout: o.timeoutMs ?? 30 * 60_000, maxBuffer: 16 * 1024 * 1024 });
    } catch (e) {
      const err = e as { stderr?: string; message: string };
      throw new Error(
        redact(`Could not clone ${o.name}: ${(err.stderr || err.message).toString().slice(0, 400).trim()}`, secrets),
      );
    }
    return await collectLocalGit(dest, o.name, o.since, { env: cleanGitEnv(home), branches: o.branches });
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
}

export async function collectGitRemoteSource(src: SourceOf<'git-remote'>, ctx: CollectContext): Promise<CollectResult> {
  const say = ctx.onProgress ?? (() => {});
  const auth: CloneAuth = { tokenUser: src.token_user };
  if (src.token_env) {
    auth.token = ctx.env[src.token_env];
    if (!auth.token) throw new Error(`The variable ${src.token_env} with the token of the repository is missing.`);
  }
  if (src.ssh_key_env) {
    auth.sshKey = ctx.env[src.ssh_key_env];
    if (!auth.sshKey) throw new Error(`The variable ${src.ssh_key_env} with the deploy key is missing.`);
    auth.knownHosts = src.known_hosts_env ? ctx.env[src.known_hosts_env] : undefined;
    if (!auth.knownHosts)
      throw new Error(
        `known_hosts_env (or its variable ${src.known_hosts_env ?? ''}) is missing: the known_hosts line of the ssh server.`.replace(
          '  ',
          ' ',
        ),
      );
  }
  const name = src.name ?? repoNameOf(src.url);
  const { events, names } = await collectGitRemote({
    url: src.url,
    name,
    branch: src.branch,
    depth: src.depth,
    since: ctx.since,
    // Whoever names a branch reads that one, unless they also ask for all.
    branches: src.branches ?? (src.branch ? 'default' : 'all'),
    auth,
    insecure: src.insecure,
  });
  say(`git ${name}: ${[...events.values()].reduce((t, e) => t + e.commits.length, 0)} commits`);
  return { events, names, unmatched: new Map() };
}

// ------------------------------------------------------------------ Gogs: lists through the API and reads by cloning

interface GogsRepo {
  name: string;
  full_name: string;
  private: boolean;
  fork: boolean;
  empty?: boolean;
  owner?: { username?: string; login?: string };
}

export async function collectGogs(src: SourceOf<'gogs'>, ctx: CollectContext): Promise<CollectResult> {
  const token = ctx.env[src.token_env];
  if (!token) throw new Error(`The variable ${src.token_env} with a Gogs access token (${src.host}) is missing.`);
  const say = ctx.onProgress ?? (() => {});
  const origin = originOf(src.host, src.insecure);
  const api = new ApiClient({
    base: `${origin}/api/v1`,
    headers: { Authorization: `token ${token}`, Accept: 'application/json' },
    fetch: ctx.fetch,
    ...waiting(ctx),
  });
  const out = emptyResult();
  for (const owner of src.owners) {
    const o = encodeURIComponent(owner);
    // Gogs returns all the repositories at once and supports no pagination.
    const top: Step = { source: `Gogs ${src.host}/${owner}`, step: 'repositories', warn: ctx.warn };
    const list = await attempt(top, async () => {
      try {
        return await api.json<GogsRepo[]>(`/orgs/${o}/repos`);
      } catch (e) {
        if ((e as { status?: number }).status !== 404) throw e;
        return api.json<GogsRepo[]>(`/users/${o}/repos`);
      }
    });
    const repos = capRepos(
      upstreamFirst(
        filterRepos(list, src.repos, ctx),
        (r) => r.fork,
        (r) => r.full_name,
      ),
      ctx.maxRepos ?? MAX_REPOS,
      (r) => r.name,
      top,
    );
    say(`Gogs ${src.host}/${owner}: ${repos.length} repositories`);
    for (const r of repos) {
      const url = `${origin}/${encodeURIComponent(owner)}/${encodeURIComponent(r.name)}.git`;
      const got = await collectGitRemote({
        url,
        name: r.name,
        depth: src.depth,
        since: ctx.since,
        auth: { token, tokenUser: 'x-access-token' },
        insecure: src.insecure && isLoopbackHost(src.host),
      });
      for (const [k, v] of got.events) {
        const prev = out.events.get(k);
        out.events.set(k, prev ? mergeEvents(prev, v) : v);
      }
      for (const [k, v] of got.names) out.names.set(k, v);
      say(`  ${r.full_name}: ${[...got.events.values()].reduce((t, e) => t + e.commits.length, 0)} commits`);
    }
  }
  return out;
}

function filterRepos(list: GogsRepo[], filter: RepoFilter, ctx: CollectContext): GogsRepo[] {
  return list.filter(
    (r) => (ctx.visibility === 'all' || !r.private) && !r.empty && repoAllowed(filter, r.name, { fork: r.fork }),
  );
}
