#!/usr/bin/env node
// The browser tests as continuous integration runs them: one suite per job.
//   node scripts/e2e/suites.ts list            the matrix of the workflow, as JSON
//   node scripts/e2e/suites.ts run <suite>     runs one, on the demonstration site already built in dist-demo
// Every suite writes its log and screenshots to e2e-out/<suite>. Playwright is taken from PW_MODULE and NODE_PATH.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { serverUp } from '../utils/wait.ts';

/** The designs the engine ships: the folders of the player with their own `design.json`. */
const DESIGN_DIR = 'packages/web/src/story/designs';
const designs = () =>
  readdirSync(DESIGN_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => JSON.parse(readFileSync(join(DESIGN_DIR, e.name, 'design.json'), 'utf8')).id)
    .sort();

const DEMO = 'http://localhost:8080';
/** A step of a suite: a script of Node, its arguments and its environment. `out` is the folder of the suite. */
type Env = Record<string, string>;
interface Step {
  script: string;
  args: string[];
  env: Env;
}
type Suite = (out: string) => Step[];
const step = (script: string, args: string[] = [], env: Env = {}): Step => ({ script, args, env });
const story = (out: string, env: Env) => step('scripts/e2e/story/story.ts', [DEMO, out], env);

function suites(): Record<string, Suite> {
  // The longest first: jobs start in this order when there are more of them than runners.
  const all: Record<string, Suite> = {};
  // The default design. Every width once and both schemes, a job for each step so that none takes long.
  for (const [vp, scheme] of [
    ['1440', 'light'],
    ['1024', 'dark'],
    ['768', 'light'],
    ['420', 'dark'],
    ['360', 'light'],
  ]) {
    const env =
      (part: string, more?: Env): Suite =>
      (out) => [story(out, { VP: vp, SCHEME: scheme, STEPS: part, NO_SIZES: '1', NO_WEBSHARE: '1', ...more })];
    for (const part of ['slides', 'detail']) all[`story-${part}-${vp}-${scheme}`] = env(part);
    // At 1440 every screen is shared in every format, by far the slowest step: its screens are dealt among three jobs.
    if (vp === '1440')
      for (const n of [1, 2, 3]) all[`story-share-${vp}-${scheme}-${n}of3`] = env('share', { SHARD: `${n}/3` });
    else all[`story-share-${vp}-${scheme}`] = env('share');
  }
  // What does not depend on those: touch screens, the size of the stage on computers and the native share picker.
  for (const [name, sizes] of [
    ['phones', '360x640,390x844'],
    ['sideways', '800x360,667x375'],
    ['tablets', '420x880,1024x768'],
  ]) {
    all[`story-touch-${name}`] = (out) => [story(out, { VP: '', STEPS: 'touch', TOUCH: sizes })];
  }
  all['story-sizes'] = (out) => [story(out, { VP: '', STEPS: 'slides,share' })];
  const cjs =
    (name: string, env: Env = {}): Suite =>
    (out) => [
      step(name === 'admin' ? 'scripts/e2e/admin/admin.ts' : `scripts/e2e/${name}.ts`, [], { OUT: out, ...env }),
    ];
  for (const scheme of ['light', 'dark']) all[`home-cards-${scheme}`] = cjs('home-cards', { SCHEMES: scheme });
  // Every design: the layout of its screens, and one page resized many times.
  for (const id of designs()) {
    all[`design-${id}`] = (out) => [
      step('scripts/e2e/layout/layout.ts', [DEMO, '--design', id], {
        VP: '360,1440,800x360',
        LOCALES: 'es-ES',
        DATA: 'full,stress',
        OUT: out,
      }),
      story(out, { VP: '', STEPS: 'resize', DESIGNS: id }),
    ];
  }
  for (const part of ['platforms', 'walk'])
    for (const scheme of ['light', 'dark'])
      all[`admin-${part}-${scheme}`] = cjs('admin', { ONLY: part, SCHEMES: scheme });
  for (const part of ['flows', 'people', 'details']) all[`admin-${part}`] = cjs('admin', { ONLY: part });
  for (const name of ['years', 'signin', 'credentials', 'link']) all[name] = cjs(name);
  all.pwa = (out) => [step('scripts/e2e/pwa/pwa.ts', ['dist-demo', '--shots', out])];
  // The engines of an iPhone, an iPad and Firefox: a job for each device.
  for (const device of ['iphone', 'iphone-landscape', 'ipad', 'ipad-landscape', 'firefox-390', 'firefox-1440'])
    all[`devices-${device}`] = (out) => [step('scripts/e2e/devices/devices.ts', [device], { OUT: out })];
  // What a screen reader meets.
  for (const part of ['pages', 'story', 'admin'])
    for (const scheme of ['light', 'dark'])
      all[`a11y-${part}-${scheme}`] = (out) => [step('scripts/e2e/a11y/a11y.ts', [part, scheme], { OUT: out })];
  all.preview = () => [step('scripts/e2e/preview/preview.ts')];
  return all;
}

async function run(name: string) {
  const suite = suites()[name];
  if (!suite) {
    console.error(`Unknown suite: ${name}`);
    process.exit(2);
  }
  const out = join('e2e-out', name);
  mkdirSync(out, { recursive: true });
  const log = createWriteStream(join(out, 'log.txt'));
  const servers: ReturnType<typeof spawn>[] = [];
  const serve = (folder: string, port: number) =>
    servers.push(spawn(process.execPath, ['scripts/dev/serve.ts', folder, String(port)], { stdio: 'ignore' }));
  process.on('exit', () => servers.forEach((s) => s.kill()));
  if (
    spawnSync(process.execPath, ['scripts/e2e/fixture.ts', 'dist-demo', 'dist-admin'], { stdio: 'inherit' }).status !==
    0
  )
    process.exit(1);
  serve('dist-demo', 8080);
  serve('dist-admin', 8081);
  await serverUp(DEMO);
  await serverUp('http://localhost:8081');
  let failed = 0;
  // Every step runs, also after one has failed: a single run tells all that is wrong.
  for (const { script, args, env } of suite(out)) {
    console.log(`\n=== ${script} ${args.join(' ')}`);
    const code = await new Promise((done) => {
      const child = spawn(process.execPath, [script, ...args], {
        env: { ...process.env, ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      for (const stream of [child.stdout, child.stderr])
        stream.on('data', (d) => {
          process.stdout.write(d);
          log.write(d);
        });
      child.on('close', done);
    });
    if (code !== 0) failed++;
  }
  log.end(() => process.exit(failed ? 1 : 0));
}

const [command, name] = process.argv.slice(2);
/** What a suite needs on the runner: a build of the repository and which engine, if any. */
const needs = (suite: string) => ({
  suite,
  install: suite === 'signin' || suite === 'preview',
  browser:
    suite === 'preview'
      ? ''
      : /^devices-i(phone|pad)/.test(suite)
        ? 'webkit'
        : /^devices-firefox/.test(suite)
          ? 'firefox'
          : 'chromium',
});

if (command === 'list') console.log(JSON.stringify(Object.keys(suites()).map(needs)));
else if (command === 'run' && name) await run(name);
else {
  console.error('Usage: node scripts/e2e/suites.ts list | run <suite>');
  process.exit(2);
}
