import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { clearExtMetrics, CodedError, type WrappedBundle } from '@git-wrapped/core';
import { buildDemo, buildFromConfig, type PersonFile } from '../../src/pipeline';
import { forbiddenApis, loadModules } from '../../src/modules';
import { personText, readPerson } from '../site-fixture';

const fixture = fileURLToPath(new URL('../../../module-api/test/fixtures/coffee', import.meta.url));
const made: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'gw-mod-'));
  made.push(d);
  return d;
};
afterEach(() => {
  clearExtMetrics();
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
});

const now = new Date('2026-12-20T12:00:00Z');

/** A configuration repository with a git history, the example module and its data. */
function repository(
  extra = '',
  cups: unknown = { ana: { cups: 700, favourite: 'Latte', shops: ['Corner'] }, nobody: { cups: 1 } },
): { cwd: string; cfg: string } {
  const cwd = tmp();
  const src = tmp();
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Ana Dev',
    GIT_AUTHOR_EMAIL: 'ana@x.io',
    GIT_COMMITTER_NAME: 'Ana Dev',
    GIT_COMMITTER_EMAIL: 'ana@x.io',
  };
  execFileSync('git', ['init', '-q', '-b', 'main', src]);
  for (let i = 0; i < 4; i++) {
    writeFileSync(join(src, `f${i}.ts`), `export const a${i} = ${i};\n`);
    execFileSync('git', ['-C', src, 'add', '-A'], { env });
    execFileSync('git', ['-C', src, 'commit', '-q', '-m', `feat: ${i}`], {
      env: {
        ...env,
        GIT_AUTHOR_DATE: `2026-03-0${i + 1}T10:00:00Z`,
        GIT_COMMITTER_DATE: `2026-03-0${i + 1}T10:00:00Z`,
      },
    });
  }
  cpSync(fixture, join(cwd, 'modules/coffee'), { recursive: true });
  mkdirSync(join(cwd, 'data'));
  writeFileSync(join(cwd, 'data/coffee.json'), JSON.stringify(cups));
  mkdirSync(join(cwd, 'config'));
  const cfg = join(cwd, 'config/wrapped.yml');
  writeFileSync(
    cfg,
    `title: M\nperiod: { mode: calendar-year, year: 2026 }\npeople_mode: list\nsources:\n  - type: git\n    path: ${JSON.stringify(src)}\npeople:\n  - id: ana\n    name: Ana Dev\n    accounts: [{ platform: github, login: ana-dev }]\n    aliases: ["email:ana@x.io"]\n${extra}`,
  );
  return { cwd, cfg };
}

/** A web folder with a page, as the built one. */
function web(): string {
  const d = tmp();
  writeFileSync(join(d, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
  return d;
}

const build = async (cwd: string, cfg: string, extra: { modules?: string[] } = {}) => {
  const out = tmp();
  const logs: string[] = [];
  await buildFromConfig(cfg, { out, cwd, now, log: (m) => logs.push(m), env: {}, webDir: web(), ...extra });
  return { out, log: logs.join('\n'), ana: () => readPerson(out, 'ana').bundles['2026'] as WrappedBundle };
};

describe('modules', () => {
  it('adds data, screens, rules and its own script and styles to the site', async () => {
    const { cwd, cfg } = repository('modules: [./modules/coffee]\n');
    const { out, log, ana } = await build(cwd, cfg);
    const b = ana();
    expect(b.stats.ext.coffee).toMatchObject({ cups: 700 });
    expect(b.slides).toEqual(expect.arrayContaining(['coffee', 'mugs']));
    expect(b.profile.badges.map((x) => x.id)).toContain('barista');
    expect(log).toContain('module “coffee”: data for 1 people');
    expect(log).toContain('1 identifiers');
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toContain('<script src="./modules.js"></script>');
    expect(html).toContain('href="./modules.css"');
    expect(html).toMatch(/Content-Security-Policy/i);
    expect(html).not.toContain("'unsafe-eval'");
    expect(readFileSync(join(out, 'modules.css'), 'utf8')).toContain('.shops');
    expect(forbiddenApis(readFileSync(join(out, 'modules.js'), 'utf8'))).toEqual([]);
  });

  it('accepts modules from the command line and options from the configuration', async () => {
    const { cwd, cfg } = repository('modules:\n  - path: ./modules/coffee\n    options: { file: data/other.json }\n');
    writeFileSync(join(cwd, 'data/other.json'), JSON.stringify({ ana: { cups: 3, favourite: 'Tea', shops: [] } }));
    const first = await build(cwd, cfg);
    expect(first.ana().stats.ext.coffee).toMatchObject({ cups: 3 });
    const plain = repository();
    const second = await build(plain.cwd, plain.cfg, { modules: ['./modules/coffee'] });
    expect(second.ana().slides).toContain('coffee');
  });

  it('builds without a module when none is configured', async () => {
    const { cwd, cfg } = repository();
    const { out, ana, log } = await build(cwd, cfg);
    expect(log).toContain('nobody will be able to');
    expect(ana().slides).not.toContain('coffee');
    expect(existsSync(join(out, 'modules.js'))).toBe(false);
  });

  it('a missing optional file is a warning, not an error', async () => {
    const { cwd, cfg } = repository('modules: [./modules/coffee]\n');
    rmSync(join(cwd, 'data/coffee.json'));
    const { log, ana } = await build(cwd, cfg);
    expect(log).toContain('does not find data/coffee.json');
    expect(ana().slides).not.toContain('coffee');
  });

  it('the demonstration site includes the data of the demonstration person', async () => {
    const cwd = tmp();
    cpSync(fixture, join(cwd, 'modules/coffee'), { recursive: true });
    const out = tmp();
    await buildDemo({ out, cwd, now, modules: ['./modules/coffee'], webDir: web(), log: () => {} });
    const demo = readPerson(out, 'demo');
    expect((demo.bundles['2026'] as WrappedBundle).slides).toContain('coffee');
  });

  it('gives the data of each period to that period and to no other', async () => {
    const { cwd, cfg } = repository('modules: [./m]\n');
    // One commit more in 2025 and in 2027, so that the person has three years.
    const src = JSON.parse(/path: (".*")/.exec(readFileSync(cfg, 'utf8'))![1]!) as string;
    for (const date of ['2025-05-02T10:00:00Z', '2027-01-01T05:00:00Z']) {
      writeFileSync(join(src, `y${date.slice(0, 4)}.ts`), 'export const y = 1;\n');
      execFileSync('git', ['-C', src, 'add', '-A']);
      execFileSync('git', ['-C', src, 'commit', '-q', '-m', 'feat: year'], {
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'Ana Dev',
          GIT_AUTHOR_EMAIL: 'ana@x.io',
          GIT_COMMITTER_NAME: 'Ana Dev',
          GIT_COMMITTER_EMAIL: 'ana@x.io',
          GIT_AUTHOR_DATE: date,
          GIT_COMMITTER_DATE: date,
        },
      });
    }
    mkdirSync(join(cwd, 'm'));
    writeFileSync(
      join(cwd, 'm/index.ts'),
      `import { defineModule } from '@git-wrapped/module-api';
defineModule({ id: 'mine', data: { provide: ({ period }) => ({ data: period.label === '2026' ? { ana: { cups: 900 } } : {} }) },
  slides: [{ id: 'mine', act: 3, colors: ['ink', 'white', 'mint', 'blue'], when: [{ path: 'cups', gt: 0 }], html: () => '' }],
  texts: { en: { 'slide.mine': 'Mine', 'badge.many': 'Many', 'badge.many.rule': 'Many.' }, es: { 'slide.mine': 'Mío', 'badge.many': 'Muchas', 'badge.many.rule': 'Muchas.' } },
  rules: { metrics: { cups: { label: 'Cups', min: 0, max: 1000, path: 'cups' } }, badges: [{ id: 'many', icon: 'star', rarity: 2, when: { metric: 'cups', gte: 500 } }] } });
`,
    );
    writeFileSync(cfg, readFileSync(cfg, 'utf8').replace(', year: 2026', ''));
    const out = tmp();
    const logs: string[] = [];
    await buildFromConfig(cfg, {
      out,
      cwd,
      now: new Date('2027-01-01T12:00:00Z'),
      log: (m) => logs.push(m),
      env: {},
      webDir: web(),
    });
    const ana = readPerson(out, 'ana');
    expect(ana.current).toBe('2026');
    expect(Object.keys(ana.bundles)).toEqual(['2025', '2026', '2027']);
    for (const [label, b] of Object.entries(ana.bundles)) {
      const own = label === '2026';
      expect(b.stats.ext.mine, label).toEqual(own ? { cups: 900 } : undefined);
      expect(b.slides.includes('mine'), label).toBe(own);
      expect(
        b.profile.badges.some((x) => x.id === 'many'),
        label,
      ).toBe(own);
    }
    expect(logs.join('\n')).toContain('module “mine”: data for 0 people in 2025');
  });

  it('gives the provider the activity of each person in each period, and only of those who did something', async () => {
    const { cwd, cfg } = repository(
      '  - id: idle\n    name: Idle\n    accounts: [{ platform: github, login: idle }]\nmodules: [./m]\n',
    );
    mkdirSync(join(cwd, 'm'));
    // A commit dated after the build is left out, as in the Wrapped of the person.
    const src = JSON.parse(/path: (".*")/.exec(readFileSync(cfg, 'utf8'))![1]!) as string;
    execFileSync('git', ['-C', src, 'commit', '--allow-empty', '-q', '-m', 'feat: later'], {
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Ana Dev',
        GIT_AUTHOR_EMAIL: 'ana@x.io',
        GIT_COMMITTER_NAME: 'Ana Dev',
        GIT_COMMITTER_EMAIL: 'ana@x.io',
        GIT_AUTHOR_DATE: '2026-12-30T10:00:00Z',
        GIT_COMMITTER_DATE: '2026-12-30T10:00:00Z',
      },
    });
    // The module hands back to Ana everything it was given.
    writeFileSync(
      join(cwd, 'm/index.ts'),
      `import { defineModule } from '@git-wrapped/module-api';
defineModule({ id: 'mine', data: { provide: ({ activity }) => ({ data: { ana: { activity } } }) } });
`,
    );
    const { ana } = await build(cwd, cfg);
    expect(ana().stats.ext.mine).toEqual({
      activity: {
        ana: {
          commits: 4,
          reviews: 0,
          pullRequests: 0,
          activeDays: 4,
          longestStreak: 4,
          repositories: 1,
          languages: 1,
          monthly: [{ month: '2026-03', commits: 4 }],
        },
      },
    });
    expect(ana().stats['volume.commits']).toBe(4);
  });

  it('leaves out of the activity whoever is excluded or not part of the instance', async () => {
    const { cwd, cfg } = repository(
      '  - id: bo\n    name: Bo Dev\n    accounts: [{ platform: github, login: bo-dev }]\n    aliases: ["email:bo@x.io"]\nmodules: [./m]\n',
    );
    const src = JSON.parse(/path: (".*")/.exec(readFileSync(cfg, 'utf8'))![1]!) as string;
    for (const [who, mail] of [
      ['Bo Dev', 'bo@x.io'],
      ['Stranger', 'stranger@x.io'],
    ] as const) {
      writeFileSync(join(src, `${mail}.ts`), 'export const z = 1;\n');
      execFileSync('git', ['-C', src, 'add', '-A']);
      execFileSync('git', ['-C', src, 'commit', '-q', '-m', 'feat: z'], {
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: who,
          GIT_AUTHOR_EMAIL: mail,
          GIT_COMMITTER_NAME: who,
          GIT_COMMITTER_EMAIL: mail,
          GIT_AUTHOR_DATE: '2026-04-01T10:00:00Z',
          GIT_COMMITTER_DATE: '2026-04-01T10:00:00Z',
        },
      });
    }
    mkdirSync(join(cwd, 'm'));
    writeFileSync(
      join(cwd, 'm/index.ts'),
      `import { defineModule } from '@git-wrapped/module-api';
defineModule({ id: 'mine', data: { provide: ({ activity }) => ({ data: { ana: { seen: Object.keys(activity).sort() } } }) } });
`,
    );
    expect((await build(cwd, cfg)).ana().stats.ext.mine).toEqual({ seen: ['ana', 'bo'] });
    writeFileSync(cfg, `${readFileSync(cfg, 'utf8')}exclude: [bo-dev]\n`);
    expect((await build(cwd, cfg)).ana().stats.ext.mine).toEqual({ seen: ['ana'] });
  });

  it('the activity is a copy: changing it alters neither the build nor what another module receives', async () => {
    const { cwd, cfg } = repository('modules: [./vandal, ./witness]\n');
    for (const [dir, body] of [
      [
        'vandal',
        'const a = activity.ana!; a.commits = 999; a.monthly.length = 0; delete activity.ana; return { data: {} };',
      ],
      [
        'witness',
        'return { data: { ana: { commits: activity.ana?.commits, months: activity.ana?.monthly.length } } };',
      ],
    ] as const) {
      mkdirSync(join(cwd, dir));
      writeFileSync(
        join(cwd, dir, 'index.ts'),
        `import { defineModule } from '@git-wrapped/module-api';
defineModule({ id: '${dir}', data: { provide: ({ activity }) => { ${body} } } });
`,
      );
    }
    const b = (await build(cwd, cfg)).ana();
    expect(b.stats.ext.witness).toEqual({ commits: 4, months: 1 });
    expect(b.stats['volume.commits']).toBe(4);
    expect(b.stats['volume.monthly']).toEqual([{ month: '2026-03', commits: 4 }]);
  });

  it('nothing of the activity reaches the published data by itself', async () => {
    const { cwd, cfg } = repository('modules: [./m]\n');
    mkdirSync(join(cwd, 'm'));
    // The activity is only computed for a module with a data provider: the same site is built with one that ignores it and with none.
    const published = async (data: string) => {
      writeFileSync(
        join(cwd, 'm/index.ts'),
        `import { defineModule } from '@git-wrapped/module-api';
defineModule({ id: 'mine', ${data} });
`,
      );
      const { out } = await build(cwd, cfg);
      return [readFileSync(join(out, 'data/config.json'), 'utf8'), personText(out, 'ana')];
    };
    const ignoring = await published('data: { provide: () => ({ data: {} }) }');
    expect(ignoring).toEqual(await published("name: 'mine'"));
    expect(ignoring.join()).not.toMatch(/"activity"|"pullRequests"/);
  });

  it('old keys give a clear notice and the build goes on', async () => {
    const { cwd, cfg } = repository('edition: team\nimpact: data/impact.json\n');
    const { log, ana } = await build(cwd, cfg);
    expect(log).toMatch(/“edition” .*module/s);
    expect(log).toMatch(/“impact” .*module/s);
    expect(ana().slides).toContain('commits');
  });

  it('a rule that uses a metric nobody provides is reported', async () => {
    const { cwd, cfg } = repository('rules: rules.yml\n');
    writeFileSync(
      join(cwd, 'config/rules.yml'),
      'badges:\n  - { id: far, icon: star, rarity: 1, when: { metric: reach, gte: 1 } }\n',
    );
    const { log } = await build(cwd, cfg);
    expect(log).toMatch(/metric “reach”.*module/);
  });

  const bad = async (source: string): Promise<string> => {
    const cwd = tmp();
    mkdirSync(join(cwd, 'm'));
    writeFileSync(join(cwd, 'm/index.ts'), source);
    try {
      await loadModules([{ path: './m', options: {} }], { cwd });
      return 'loaded';
    } catch (e) {
      return (e as Error).message;
    }
  };
  const define = (body: string) =>
    `import { defineModule } from '@git-wrapped/module-api';\ndefineModule({ id: 'mine', ${body} });\n`;

  it('rejects paths outside the repository and modules that do not exist', async () => {
    const cwd = tmp();
    await expect(loadModules([{ path: '../elsewhere', options: {} }], { cwd })).rejects.toThrow(/outside/);
    await expect(loadModules([{ path: './nothing', options: {} }], { cwd })).rejects.toThrow(/does not exist/);
    await expect(loadModules([{ path: 'no-such-package', options: {} }], { cwd })).rejects.toThrow(/is not found/);
  });

  it('rejects invalid definitions with the reason', async () => {
    expect(await bad(define('surprise: 1'))).toMatch(/surprise/);
    expect(await bad(define('styles: "a{background:url(x.png)}"'))).toMatch(/url\(\)/);
    expect(
      await bad(
        define(
          'slides: [{ id: "commits", act: 1, colors: ["ink","white","mint","blue"], html: () => "" }], texts: { en: { "slide.commits": "x" } }',
        ),
      ),
    ).toMatch(/already exists/);
    expect(await bad('export const nothing = 1;')).toMatch(/registered nothing/);
  });

  it('wants the id of the module in front of every keyframes name', async () => {
    const styles = (css: string) => define(`styles: ${JSON.stringify(css)}`);
    for (const css of [
      '@keyframes grow{to{opacity:1}}',
      '@-webkit-keyframes grow{to{opacity:1}}',
      '@KEYFRAMES "grow"{to{opacity:1}}',
      '@keyframes/* a */grow{to{opacity:1}}',
      '@keyframes mine{to{opacity:1}}',
      '@keyframes mine-a{to{opacity:1}}@media (min-width:1px){@keyframes theirs-b{to{opacity:1}}}',
    ]) {
      expect(await bad(styles(css)), css).toMatch(/@keyframes .*must start with “mine-”/);
    }
    expect(
      await bad(
        styles(
          '/* @keyframes grow */@keyframes mine-grow{to{opacity:1}}@-webkit-keyframes "mine-fade"{to{opacity:0}}.a{animation:mine-grow 1s}',
        ),
      ),
    ).toBe('loaded');
  });

  it('says it in the language of whoever builds', async () => {
    const cwd = tmp();
    mkdirSync(join(cwd, 'm'));
    writeFileSync(join(cwd, 'm/index.ts'), define('styles: "@keyframes grow{to{opacity:1}}"'));
    const e = await loadModules([{ path: './m', options: {} }], { cwd }).then(
      () => null,
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(CodedError);
    expect((e as CodedError).text('es')).toContain('debe empezar por «mine-»');
  });

  it('rejects storage, network and dynamic code', async () => {
    expect(await bad(define('name: typeof localStorage === "undefined" ? "a" : localStorage.getItem("k")!'))).toMatch(
      /localStorage/,
    );
    expect(await bad(`fetch('https://x.test');\n${define('name: "a"')}`)).toMatch(/fetch/);
  });

  it('calls the demonstration provider with one object, as its type says', async () => {
    const cwd = tmp();
    mkdirSync(join(cwd, 'm'));
    writeFileSync(
      join(cwd, 'm/index.ts'),
      define('data: { provide: () => ({ data: {} }), demo: ({ id, year }) => ({ id, year }) }'),
    );
    const c = await loadModules([{ path: './m', options: {} }], { cwd });
    expect(c!.demo(0, 'demo', 2026)).toEqual({ id: 'demo', year: 2026 });
  });

  it('runs the provider with no access to the process', async () => {
    const cwd = tmp();
    mkdirSync(join(cwd, 'm'));
    writeFileSync(
      join(cwd, 'm/index.ts'),
      define(
        'data: { provide: () => ({ data: { a: { env: typeof (globalThis as any).process, req: typeof (globalThis as any).require } } }) }',
      ),
    );
    const c = await loadModules([{ path: './m', options: {} }], { cwd });
    expect(c!.provide(0, {})).toEqual({ data: { a: { env: 'undefined', req: 'undefined' } } });
  });
});
