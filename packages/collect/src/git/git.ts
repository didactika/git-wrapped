import { execFile } from 'node:child_process';
import { devNull } from 'node:os';
import { promisify } from 'node:util';
import { emptyEvents, redact, type PersonEvents } from '@git-wrapped/core';
import { languageOfPath } from '../shared/common';

const run = promisify(execFile);

/** What `git log` needs of this repository, without running anything the repository brings (hooks, filters, external diff tools). */
export const SAFE_GIT_ARGS = (safeDir?: string): string[] => [
  '-c',
  `core.hooksPath=${devNull}`,
  '-c',
  'core.fsmonitor=false',
  '-c',
  'core.pager=cat',
  '-c',
  'diff.external=',
  '-c',
  'core.attributesFile=',
  '-c',
  'log.showSignature=false',
  ...(safeDir ? ['-c', `safe.directory=${safeDir}`] : []),
];

/** Reads the history of a local git repository, from any remote, with exact lines per language. */
export async function collectLocalGit(
  path: string,
  repoName: string,
  since?: string,
  opts: { env?: NodeJS.ProcessEnv } = {},
): Promise<{ events: Map<string, PersonEvents>; names: Map<string, string> }> {
  const args = [
    ...SAFE_GIT_ARGS(path),
    '-C',
    path,
    'log',
    '--numstat',
    '--no-renames',
    '--no-ext-diff',
    '--no-textconv',
    '--pretty=format:%x01%x02%H%x1f%aI%x1f%P%x1f%an%x1f%ae%x1f%s%n%b%x00',
  ];
  if (since) args.push(`--since=${since}`);
  let stdout: string;
  try {
    ({ stdout } = await run('git', args, { maxBuffer: 1024 * 1024 * 512, env: opts.env ?? process.env }));
  } catch (e) {
    const err = e as { stderr?: string; message: string };
    // An empty repository has nothing to tell.
    if (/does not have any commits yet/.test(err.stderr ?? '')) return { events: new Map(), names: new Map() };
    throw new Error(
      redact(`git log failed in ${repoName}: ${(err.stderr || err.message).toString().slice(0, 400).trim()}`),
    );
  }
  const events = new Map<string, PersonEvents>();
  const names = new Map<string, string>();
  for (const block of stdout.split('\x01\x02').slice(1)) {
    const [head = '', ...rest] = block.split('\n');
    const [sha = '', date = '', parents = '', name = '', email = '', ...subject] = head.split('\x1f');
    const key = `email:${email.toLowerCase()}`;
    names.set(key, name);
    const body = rest.join('\n');
    const [msgPart = '', statPart = ''] = body.split('\0');
    let additions = 0;
    let deletions = 0;
    let files = 0;
    const langs: Record<string, number> = {};
    for (const line of statPart.split('\n')) {
      const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line.trim());
      if (!m) continue;
      const a = m[1] === '-' ? 0 : Number(m[1]);
      const d = m[2] === '-' ? 0 : Number(m[2]);
      additions += a;
      deletions += d;
      files++;
      const lang = languageOfPath(m[3] as string);
      if (lang && a) langs[lang] = (langs[lang] ?? 0) + a;
    }
    let ev = events.get(key);
    if (!ev) {
      ev = emptyEvents();
      events.set(key, ev);
    }
    const message = [subject.join(' '), msgPart.trim()].filter(Boolean).join('\n');
    ev.commits.push({
      repo: repoName,
      sha,
      date,
      additions,
      deletions,
      files,
      message,
      langs,
      merge: parents.trim().split(' ').filter(Boolean).length > 1,
    });
  }
  return { events, names };
}
