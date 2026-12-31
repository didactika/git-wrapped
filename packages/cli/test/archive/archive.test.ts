/** The archive of closed years: it outlives its sources, it is never read without being checked and nothing in it is lost by accident. */
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { emptyEvents, parseConfig, randomKey, type StoredPerson, type WrappedBundle } from '@git-wrapped/core';
import type { Assembled, Notice } from '@git-wrapped/collect/node';
import { openArchive, parseRebuild, type Rebuild } from '../../src/archive';
import { restoreArchive } from '../../src/archive/branch';
import { buildFromConfig, saveDataset, writeSite } from '../../src/pipeline';
import { fakeWeb } from '../site-fixture';

const now = new Date('2026-12-29T12:00:00Z');
const MASTER = 'm'.repeat(43);
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-archive-'));
const everyFile = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? everyFile(p) : [p];
  });
const files = (dir: string) =>
  everyFile(dir)
    .map((f) => relative(dir, f).replaceAll('\\', '/'))
    .sort();

/** `commits` commits in each year, in a repository named after it. */
function person(id: string, years: number[], commits = 10): Assembled {
  const events = emptyEvents();
  for (const y of years) {
    for (let i = 0; i < commits; i++)
      events.commits.push({
        repo: `acme/repo-of-${y}`,
        sha: `${id}-${y}-${i}`,
        date: `${y}-03-${String(i + 10)}T10:00:00Z`,
        additions: 5,
        deletions: 1,
        files: 1,
        message: 'feat: x',
      });
  }
  return {
    person: { id, name: id.toUpperCase(), accounts: [{ platform: 'github', login: id }] },
    events,
    sources: ['github'],
  };
}
const team = () => [person('ana', [2024, 2025, 2026]), person('bea', [2025])];

interface Run {
  dir: string;
  people?: Assembled[];
  yaml?: string;
  key?: string;
  previous?: string;
  rebuild?: Rebuild;
  force?: boolean;
  forget?: string;
  publicOnly?: boolean;
  incomplete?: boolean;
  out?: string;
}

async function build(r: Run) {
  const logs: string[] = [];
  const out = r.out ?? tmp();
  const cfg = parseConfig(`archive: { dir: a }\n${r.yaml ?? ''}`);
  const log = (m: string) => logs.push(m);
  const master = cfg.encrypt ? (r.key ?? MASTER) : '';
  const data = await openArchive(r.dir, { encrypt: cfg.encrypt, master, previous: r.previous, log });
  await writeSite({
    cfg,
    assembled: r.people ?? team(),
    out,
    now,
    env: cfg.encrypt ? { WRAPPED_MASTER_KEY: master, WRAPPED_MASTER_KEY_PREVIOUS: r.previous } : {},
    keysOut: join(tmp(), 'keys.json'),
    log,
    webDir: fakeWeb(),
    fetch: (async () => new Response('{"id":1}')) as typeof fetch,
    archive: {
      data,
      rebuild: r.rebuild,
      force: r.force,
      forget: r.forget,
      publicOnly: r.publicOnly,
      incomplete: r.incomplete,
    },
  });
  const read = <T>(f: string) => JSON.parse(readFileSync(join(out, 'data', f), 'utf8')) as T;
  return { out, logs: logs.join('\n'), read };
}
const years = (read: <T>(f: string) => T, id: string) =>
  read<StoredPerson>(`people/${id}.json`).years.map((y) => [y.year, y.summary.commits]);

describe('the archive of closed years', () => {
  it('keeps the closed years, not the current one, and publishes them when the sources no longer give them', async () => {
    const dir = tmp();
    await build({ dir });
    expect(files(dir)).toEqual([
      'entries/ana/2024.json',
      'entries/ana/2025.json',
      'entries/bea/2025.json',
      'index.json',
    ]);
    const lost = await build({ dir, people: [person('ana', [2026]), person('bea', [])] });
    expect(years(lost.read, 'ana')).toEqual([
      [2024, 10],
      [2025, 10],
      [2026, 10],
    ]);
    expect(years(lost.read, 'bea')).toEqual([[2025, 10]]);
    expect(lost.read<WrappedBundle>('people/ana/2024.json').stats['volume.commits']).toBe(10);
    expect(
      lost.read<{ id: string; repos: Record<string, unknown> }[]>('summary.json').find((r) => r.id === 'ana')!.repos,
    ).toHaveProperty('acme/repo-of-2024');
    expect(lost.read<{ archive: unknown }>('config.json').archive).toEqual([
      { year: 2025, people: 2, older: 0, changed: 0, incomplete: 0 },
      { year: 2024, people: 1, older: 0, changed: 0, incomplete: 0 },
    ]);
  });

  it('wins over the sources until a rebuild is asked for, and a rebuild that loses data needs --force', async () => {
    const dir = tmp();
    await build({ dir });
    const fewer = [person('ana', [2024, 2025, 2026], 3), person('bea', [2025])];
    const kept = await build({ dir, people: fewer });
    expect(years(kept.read, 'ana')).toEqual([
      [2024, 10],
      [2025, 10],
      [2026, 3],
    ]);
    expect(kept.logs).toContain('2 archived years differ');
    const held = await build({ dir, people: fewer, rebuild: [2024] });
    expect(years(held.read, 'ana')[0]).toEqual([2024, 10]);
    expect(held.logs).toContain('“--force”');
    const forced = await build({ dir, people: fewer, rebuild: [2024], force: true });
    expect(years(forced.read, 'ana').slice(0, 2)).toEqual([
      [2024, 3],
      [2025, 10],
    ]);
    const after = await build({ dir });
    expect(years(after.read, 'ana')[0]).toEqual([2024, 3]);
  });

  it('a year archived with earlier statistics is reported and stays until it is rebuilt', async () => {
    const dir = tmp();
    await build({ dir });
    const file = join(dir, 'entries/ana/2024.json');
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), stats: 0 }));
    const old = await build({ dir });
    expect(old.logs).toContain('earlier version of the statistics: 2024 (1)');
    expect(JSON.parse(readFileSync(file, 'utf8')).stats).toBe(0);
    const rebuilt = await build({ dir, rebuild: 'all' });
    expect(rebuilt.logs).not.toContain('earlier version');
    expect(JSON.parse(readFileSync(file, 'utf8')).stats).toBeGreaterThan(0);
  });

  it('says when the inputs of an archived year have changed, without rebuilding it', async () => {
    const dir = tmp();
    await build({ dir });
    const changed = await build({ dir, yaml: 'exclude: [somebody]' });
    expect(changed.logs).toContain('other accounts, aliases, exclusions or rules: 2024 (1), 2025 (2)');
  });

  it('does not publish who was taken out of “people”, says how many without naming them, and --forget deletes them', async () => {
    const dir = tmp();
    const yaml = (ids: string[]) =>
      `people_mode: list\npeople: [${ids.map((id) => `{ id: ${id}, name: ${id.toUpperCase()}, accounts: [{ platform: github, login: ${id} }] }`).join(', ')}]`;
    await build({ dir, yaml: yaml(['ana', 'bea']) });
    const without = await build({ dir, yaml: yaml(['ana']), people: [person('ana', [2026])] });
    expect(existsSync(join(without.out, 'data/people/bea.json'))).toBe(false);
    expect(without.logs).toContain('years of 1 people who are no longer in the configuration');
    expect(without.logs).not.toMatch(/bea/i);
    for (const f of everyFile(join(without.out, 'data'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/BEA/);
    expect(files(dir)).toContain('entries/bea/2025.json');
    const forgot = await build({ dir, yaml: yaml(['ana']), people: [person('ana', [2026])], forget: 'bea' });
    expect(forgot.logs).toContain('--forget: 1 archived years deleted');
    expect(files(dir)).toEqual(['entries/ana/2024.json', 'entries/ana/2025.json', 'index.json']);
  });

  it('an excluded person is not published from the archive', async () => {
    const dir = tmp();
    await build({ dir });
    const excluded = await build({ dir, yaml: 'exclude: [bea]', people: [person('ana', [2026])] });
    expect(existsSync(join(excluded.out, 'data/people/bea.json'))).toBe(false);
  });

  it('marks what was computed with something unread, and replaces it when a later build reads no less', async () => {
    const dir = tmp();
    const file = join(dir, 'entries/ana/2024.json');
    const stored = () => JSON.parse(readFileSync(file, 'utf8')) as { incomplete?: boolean; bundle: WrappedBundle };
    const some = [person('ana', [2024, 2025, 2026], 6), person('bea', [2025])];
    const first = await build({ dir, people: some, incomplete: true });
    expect(first.logs).toContain('are incomplete, because not everything could be read: 2024 (1), 2025 (2)');
    expect(first.read<{ archive: { incomplete: number }[] }>('config.json').archive.map((y) => y.incomplete)).toEqual([
      2, 1,
    ]);
    expect(stored().incomplete).toBe(true);
    // Reads less: the archive is kept, still incomplete.
    const less = await build({ dir, people: [person('ana', [2024, 2025, 2026], 3), person('bea', [2025])] });
    expect(years(less.read, 'ana')[0]).toEqual([2024, 6]);
    expect(stored().incomplete).toBe(true);
    // Reads more, and whole.
    const whole = await build({ dir });
    expect(years(whole.read, 'ana')[0]).toEqual([2024, 10]);
    expect(whole.logs).not.toContain('incomplete');
    expect(stored().incomplete).toBeUndefined();
    // A complete year is not touched by a later incomplete read, even a bigger one.
    await build({ dir, people: [person('ana', [2024], 12)], incomplete: true });
    expect(stored().bundle.stats['volume.commits']).toBe(10);
  });

  it('a source added after archiving does not change the closed years, and says they differ', async () => {
    const dir = tmp();
    await build({ dir });
    const added = person('ana', [2024, 2025, 2026]);
    added.events.commits.push({
      ...added.events.commits[0]!,
      repo: 'other/new',
      sha: 'new-1',
      date: '2024-05-02T10:00:00Z',
    });
    const more = await build({ dir, people: [added, person('bea', [2025])] });
    expect(years(more.read, 'ana')[0]).toEqual([2024, 10]);
    expect(more.logs).toContain('1 archived years differ');
    // The current year keeps the totals of every year that was read.
    expect(more.read<WrappedBundle>('people/ana/2026.json').years.map((y) => y.year)).toEqual([2024, 2025, 2026]);
  });

  it('does not turn a private plain archive into a public one', async () => {
    const dir = tmp();
    await build({ dir });
    await expect(build({ dir, publicOnly: true })).rejects.toThrow(/written in plain text for a private one/);
  });

  it('in a repository everyone can read, a plain archive holds only the published years', async () => {
    const dir = tmp();
    await build({ dir, yaml: 'years: { open: [2025] }', publicOnly: true });
    expect(files(dir)).toEqual(['entries/ana/2025.json', 'entries/bea/2025.json', 'index.json']);
    expect(readFileSync(join(dir, 'index.json'), 'utf8')).toMatch(/^\{"schema":1,"public":true,/);
  });
});

describe('the archive of an encrypted instance', () => {
  const yaml = 'encrypt: true';
  const archived = async () => {
    const dir = tmp();
    await build({ dir, yaml });
    return dir;
  };
  const entries = (dir: string) =>
    readdirSync(join(dir, 'entries'))
      .map((f) => join(dir, 'entries', f))
      .sort();

  it('has opaque names and nothing readable', async () => {
    const dir = await archived();
    expect(files(dir).every((f) => /^(index\.enc|entries\/[0-9a-f]{16}\.enc)$/.test(f))).toBe(true);
    for (const f of everyFile(dir)) expect(readFileSync(f, 'utf8')).not.toMatch(/repo-of|"ana"/);
  });

  it('a wrong key stops the build and overwrites nothing', async () => {
    const dir = await archived();
    const before = files(dir).map((f) => readFileSync(join(dir, f), 'utf8'));
    await expect(build({ dir, yaml, key: randomKey() })).rejects.toThrow(/another master key/);
    expect(files(dir).map((f) => readFileSync(join(dir, f), 'utf8'))).toEqual(before);
  });

  it('a changed byte, two names swapped or a missing file name the file', async () => {
    const dir = await archived();
    const [a, b] = entries(dir) as [string, string];
    const copy = tmp();
    const broken = async (
      damage: (first: string, second: string) => void,
      names: string | RegExp = relative(dir, a).replaceAll('\\', '/'),
    ) => {
      rmSync(copy, { recursive: true, force: true });
      cpSync(dir, copy, { recursive: true });
      damage(join(copy, relative(dir, a)), join(copy, relative(dir, b)));
      await expect(build({ dir: copy, yaml })).rejects.toThrow(names);
    };
    await broken((f) => {
      const t = readFileSync(f, 'utf8');
      writeFileSync(f, t.slice(0, 40) + (t[40] === 'A' ? 'B' : 'A') + t.slice(41));
    });
    await broken((f, g) => {
      const t = readFileSync(f, 'utf8');
      writeFileSync(f, readFileSync(g, 'utf8'));
      writeFileSync(g, t);
    }, /entries\/[0-9a-f]{16}\.enc cannot be decrypted/);
    await broken((f) => rmSync(f));
    rmSync(join(copy, 'index.enc'));
    await expect(build({ dir: copy, yaml })).rejects.toThrow(/no index/);
  });

  it('a new master key with the previous one encrypts everything again', async () => {
    const dir = await archived();
    const next = randomKey();
    const names = entries(dir);
    const rotated = await build({ dir, yaml, key: next, previous: MASTER });
    expect(rotated.logs).toContain('encrypted again');
    expect(entries(dir)).toHaveLength(names.length);
    expect(entries(dir).some((f) => names.includes(f))).toBe(false);
    for (const secret of [MASTER, next]) expect(rotated.logs).not.toContain(secret);
    const later = await build({ dir, yaml, key: next, previous: MASTER });
    expect(later.logs).toContain('You can remove it');
    await expect(build({ dir, yaml })).rejects.toThrow(/another master key/);
  });

  it('turning “encrypt” off stops instead of writing it in plain text', async () => {
    const dir = await archived();
    await expect(build({ dir })).rejects.toThrow(/“encrypt” is off/);
    expect(files(dir).some((f) => f.endsWith('.json'))).toBe(false);
  });

  it('turning “encrypt” on encrypts what was plain', async () => {
    const dir = tmp();
    await build({ dir });
    await build({ dir, yaml });
    expect(files(dir).every((f) => f.endsWith('.enc'))).toBe(true);
  });
});

describe('archive in a build', () => {
  it('takes what could not be read from the cached dataset, and not an empty repository or a name', async () => {
    const root = tmp();
    const file = join(root, 'wrapped.yml');
    writeFileSync(file, 'archive: { dir: archive }');
    const cache = join(root, 'dataset.json');
    const run = async (notices: Notice[]) => {
      saveDataset(cache, {
        events: new Map([['github:ana', person('ana', [2025]).events]]),
        names: new Map(),
        unmatched: [],
        notices,
      });
      await buildFromConfig(file, {
        out: join(root, 'dist'),
        webDir: fakeWeb(),
        cache,
        fromCache: true,
        env: {},
        now,
        log: () => {},
      });
      return (JSON.parse(readFileSync(join(root, 'archive/entries/ana/2025.json'), 'utf8')) as { incomplete?: boolean })
        .incomplete;
    };
    const notice = { source: 'GitHub acme', step: 'commits', reason: 'x' };
    expect(await run([notice])).toBe(true);
    expect(await run([{ ...notice, harmless: true }])).toBeUndefined();
  });

  const config = (extra: string) => {
    const root = tmp();
    mkdirSync(join(root, 'config'));
    const file = join(root, 'config/wrapped.yml');
    writeFileSync(file, `archive: { dir: ../archive }\n${extra}`);
    const cache = join(root, 'dataset.json');
    saveDataset(cache, {
      events: new Map([['github:ana', person('ana', [2025]).events]]),
      names: new Map(),
      unmatched: [],
    });
    return {
      root,
      run: (env: Record<string, string>, o: { rebuild?: Rebuild } = {}) =>
        buildFromConfig(file, {
          out: join(root, 'dist'),
          webDir: fakeWeb(),
          cache,
          fromCache: true,
          env,
          now,
          log: () => {},
          ...o,
        }),
    };
  };

  it('is off without the key', () => {
    expect(parseConfig('').archive).toBeUndefined();
    expect(() => parseConfig('history: period\narchive: { dir: a }')).toThrow(/history: all/);
  });

  it('refuses a plain archive of data that is not only public where others can read the repository', async () => {
    const c = config('visibility: all\npublish_private_data_unencrypted: true');
    await expect(c.run({ GITHUB_ACTIONS: 'true' })).rejects.toThrow(/can be read by others/);
    await c.run({ GITHUB_ACTIONS: 'true', GW_REPOSITORY_VISIBILITY: 'private' });
    expect(existsSync(join(c.root, 'archive/entries/ana/2025.json'))).toBe(true);
  });

  it('reads “all” or a list of years', () => {
    expect(parseRebuild('all')).toBe('all');
    expect(parseRebuild('2024, 2025')).toEqual([2024, 2025]);
    expect(() => parseRebuild('last')).toThrow(/rebuild-years/);
  });
});

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.org', ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

/** A bare repository that stands for the one of the workflow. */
function remote(): { server: string; path: string } {
  const root = tmp();
  git(root, 'init', '-q', '--bare', 'repo.git');
  return { server: `file://${root}`, path: join(root, 'repo.git') };
}

/** The script of the job that writes the branch, as the workflow to copy carries it. */
const workflow = parse(
  readFileSync(new URL('../../../../deploy/github/wrapped-with-archive.yml', import.meta.url), 'utf8'),
) as {
  jobs: Record<string, { permissions: Record<string, string>; if?: string; steps: { run?: string; uses?: string }[] }>;
};
const keepScript = workflow.jobs['keep-archive']!.steps.find((s) => s.run)!.run!;

function keep(
  received: Record<string, string>,
  o: { server: string; base?: string; visibility?: string; link?: boolean },
) {
  const work = tmp();
  for (const [name, text] of Object.entries(received)) {
    mkdirSync(join(work, 'received', name, '..'), { recursive: true });
    writeFileSync(join(work, 'received', name), text);
  }
  if (o.link) symlinkSync('/etc/hostname', join(work, 'received/entries/0123456789abcdef.enc'));
  writeFileSync(join(work, 'gh'), `#!/bin/sh\necho ${o.visibility ?? 'private'}\n`);
  chmodSync(join(work, 'gh'), 0o755);
  return execFileSync('bash', ['-c', keepScript], {
    cwd: work,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PATH: `${work}:${process.env.PATH}`,
      GITHUB_SERVER_URL: o.server,
      GITHUB_REPOSITORY: 'repo',
      BASE: o.base ?? '',
      GH_TOKEN: 'none',
    },
  });
}
const head = (path: string) => git(path, 'rev-parse', 'wrapped-archive');

describe('the branch of the archive', () => {
  const sealed = { 'index.enc': 'x', 'entries/00000000000000aa.enc': 'y' };

  it('the job that writes it has no other permission and runs no code of the engine', () => {
    const job = workflow.jobs['keep-archive']!;
    expect(job.permissions).toEqual({ contents: 'write' });
    // The condition, evaluated: a schedule may bring no repository in the event.
    const allowed = (event: string, ref: string, branch = '') =>
      new Function(
        'needs',
        'github',
        'format',
        `return ${job
          .if!.replaceAll('needs.build.outputs.archive', 'needs.archive')
          .replaceAll('!=', '!==')
          .replace(/(?<![!=])==/g, '===')}`,
      )(
        { archive: 'true' },
        { event_name: event, ref, event: { repository: { default_branch: branch } } },
        (f: string, x: string) => f.replace('{0}', x),
      ) as boolean;
    expect(allowed('schedule', 'refs/heads/main')).toBe(true);
    expect(allowed('workflow_dispatch', 'refs/heads/main', 'main')).toBe(true);
    expect(allowed('workflow_dispatch', 'refs/heads/other', 'main')).toBe(false);
    expect(allowed('pull_request', 'refs/heads/main', 'main')).toBe(false);
    expect(job.steps.filter((s) => s.uses).map((s) => s.uses)).toEqual([
      expect.stringMatching(/^actions\/download-artifact@[0-9a-f]{40}$/),
    ]);
    expect(keepScript).not.toContain('${{');
    expect(workflow.jobs.build!.permissions).toEqual({ contents: 'read' });
  });

  it('is one commit with no history, replaced only over the one the build read, and read back by the build', () => {
    const r = remote();
    keep(sealed, r);
    const first = head(r.path);
    expect(() => keep({ ...sealed, 'index.enc': 'z' }, r)).toThrow();
    keep({ ...sealed, 'index.enc': 'z' }, { ...r, base: first });
    expect(git(r.path, 'rev-list', '--count', 'wrapped-archive')).toBe('1');
    const root = tmp();
    writeFileSync(join(root, 'wrapped.yml'), 'archive: { dir: archive }');
    const output = join(root, 'output');
    writeFileSync(output, '');
    restoreArchive(
      join(root, 'wrapped.yml'),
      { GITHUB_SERVER_URL: r.server, GITHUB_REPOSITORY: 'repo', GITHUB_OUTPUT: output },
      () => {},
    );
    expect(files(join(root, 'archive'))).toEqual(['entries/00000000000000aa.enc', 'index.enc']);
    expect(readFileSync(output, 'utf8')).toContain(`sha=${head(r.path)}`);
  });

  it('keeps nothing when there is nothing, and nothing that is not an archive', () => {
    const r = remote();
    expect(keep({}, r)).toContain('nothing to keep');
    expect(() => keep({ ...sealed, '.github/workflows/x.yml': 'a' }, r)).toThrow();
    expect(() => keep({ ...sealed, 'readme.md': 'a' }, r)).toThrow();
    expect(() => keep({ 'entries/00000000000000aa.enc': 'y' }, r)).toThrow();
    expect(() => keep(sealed, { ...r, link: true })).toThrow();
    expect(() => keep({ 'index.json': '{"schema":1,"entries":[]}' }, { ...r, visibility: 'public' })).toThrow();
    expect(() => head(r.path)).toThrow();
    keep({ 'index.json': '{"schema":1,"public":true,"entries":[]}' }, { ...r, visibility: 'public' });
    expect(head(r.path)).toMatch(/^[0-9a-f]{40}$/);
  });

  it('a branch that does not exist is an empty archive; a repository that cannot be read stops the build', () => {
    const root = tmp();
    writeFileSync(join(root, 'wrapped.yml'), 'archive: { dir: archive }');
    const r = remote();
    const env = { GITHUB_SERVER_URL: r.server, GITHUB_REPOSITORY: 'repo' };
    restoreArchive(join(root, 'wrapped.yml'), env, () => {});
    expect(existsSync(join(root, 'archive'))).toBe(false);
    expect(() => restoreArchive(join(root, 'wrapped.yml'), { ...env, GITHUB_REPOSITORY: 'gone' }, () => {})).toThrow(
      /could not be checked/,
    );
  });
});
