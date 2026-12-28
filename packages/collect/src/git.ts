import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { emptyEvents, LANGUAGE_BY_EXT, type PersonEvents } from '@git-wrapped/core';

const run = promisify(execFile);

/** Lee el historial de un repositorio git local, de cualquier remoto, con líneas por lenguaje exactas. */
export async function collectLocalGit(path: string, repoName: string, since?: string): Promise<{ events: Map<string, PersonEvents>; names: Map<string, string> }> {
  const args = ['-C', path, 'log', '--numstat', '--no-renames', '--pretty=format:@@%H|%aI|%P|%an|%ae|%s%n%b%x00'];
  if (since) args.push(`--since=${since}`);
  const { stdout } = await run('git', args, { maxBuffer: 1024 * 1024 * 512 });
  const events = new Map<string, PersonEvents>();
  const names = new Map<string, string>();
  for (const block of stdout.split('@@').slice(1)) {
    const [head = '', ...rest] = block.split('\n');
    const [sha = '', date = '', parents = '', name = '', email = '', ...subject] = head.split('|');
    const key = `email:${email.toLowerCase()}`;
    names.set(key, name);
    const body = rest.join('\n');
    const [msgPart = '', statPart = ''] = body.split('\0');
    let additions = 0; let deletions = 0; let files = 0;
    const langs: Record<string, number> = {};
    for (const line of statPart.split('\n')) {
      const m = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line.trim());
      if (!m) continue;
      const a = m[1] === '-' ? 0 : Number(m[1]); const d = m[2] === '-' ? 0 : Number(m[2]);
      additions += a; deletions += d; files++;
      const ext = (m[3] as string).split('.').pop()?.toLowerCase() ?? '';
      const lang = LANGUAGE_BY_EXT[ext];
      if (lang && a) langs[lang] = (langs[lang] ?? 0) + a;
    }
    let ev = events.get(key);
    if (!ev) { ev = emptyEvents(); events.set(key, ev); }
    const message = [subject.join('|'), msgPart.trim()].filter(Boolean).join('\n');
    ev.commits.push({ repo: repoName, sha, date, additions, deletions, files, message, langs, merge: parents.trim().split(' ').filter(Boolean).length > 1 });
  }
  return { events, names };
}
