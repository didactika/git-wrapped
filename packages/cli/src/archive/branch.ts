/**
 * Brings the archive of closed years from the branch of the repository that runs the workflow. It only reads: the branch is
 * written by a job of the workflow that runs none of this code.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseConfig } from '@git-wrapped/core';
import { readLimited } from '../site/harden';

export const ARCHIVE_BRANCH = 'wrapped-archive';

export function restoreArchive(
  cfgPath: string,
  env: Record<string, string | undefined>,
  log: (m: string) => void,
): void {
  const cfg = parseConfig(readLimited(cfgPath, 1024 * 1024, 'The configuration file'));
  const output = (name: string, value: string) => {
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `${name}=${value}\n`);
  };
  if (!cfg.archive || cfg.demo) {
    output('enabled', 'false');
    return;
  }
  const dir = resolve(dirname(resolve(cfgPath)), cfg.archive.dir);
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repo, GW_ARCHIVE_TOKEN: token } = env;
  if (!server || !repo) throw new Error('“archive-restore” needs GITHUB_SERVER_URL and GITHUB_REPOSITORY.');
  if (existsSync(dir) && readdirSync(dir).length)
    throw new Error(`The folder of the archive (${dir}) is not empty: nothing is written over it.`);
  // The token goes to git in its environment: never in the arguments nor in a file.
  const auth: Record<string, string> = token
    ? {
        GIT_CONFIG_COUNT: '1',
        GIT_CONFIG_KEY_0: `http.${server}/.extraheader`,
        GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`,
      }
    : {};
  const git = (args: string[]) =>
    execFileSync('git', args, {
      cwd: tmpdir(),
      env: { ...process.env, ...env, ...auth, GIT_TERMINAL_PROMPT: '0' } as NodeJS.ProcessEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
    }).trim();
  const url = `${server}/${repo}.git`;
  output('enabled', 'true');
  output('dir', dir);
  try {
    git(['ls-remote', '--exit-code', url, `refs/heads/${ARCHIVE_BRANCH}`]);
  } catch (e) {
    // 2: the repository answers and has no such branch. Anything else is a failure, never an empty archive.
    if ((e as { status?: number }).status === 2) {
      log(`there is no “${ARCHIVE_BRANCH}” branch yet: the archive starts with this build`);
      output('sha', '');
      return;
    }
    throw new Error(`Whether the “${ARCHIVE_BRANCH}” branch exists could not be checked: nothing is built.`);
  }
  const tmp = mkdtempSync(join(tmpdir(), 'gw-archive-'));
  try {
    let sha: string;
    try {
      git([
        '-c',
        'core.symlinks=false',
        'clone',
        '--quiet',
        '--depth',
        '1',
        '--single-branch',
        '--branch',
        ARCHIVE_BRANCH,
        url,
        tmp,
      ]);
      sha = git(['-C', tmp, 'rev-parse', 'HEAD']);
    } catch {
      throw new Error(`The “${ARCHIVE_BRANCH}” branch exists and could not be read: nothing is built.`);
    }
    cpSync(tmp, dir, { recursive: true, filter: (from) => from !== join(tmp, '.git') });
    output('sha', sha);
    log(`archive read from the “${ARCHIVE_BRANCH}” branch`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
