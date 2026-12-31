#!/usr/bin/env node
// The browser tests as continuous integration runs them: one suite per job.
//   node scripts/e2e/suites.mjs list            the matrix of the workflow, as JSON
//   node scripts/e2e/suites.mjs run <suite>     runs one, on the demonstration site already built in dist-demo
// Every suite writes its log and screenshots to e2e-out/<suite>. Playwright is taken from PW_MODULE and NODE_PATH.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The designs the engine ships: the folders of the player with their own `design.json`. */
const DESIGN_DIR = 'packages/web/src/story/designs';
const designs = () => readdirSync(DESIGN_DIR, { withFileTypes: true }).filter((e) => e.isDirectory())
  .map((e) => JSON.parse(readFileSync(join(DESIGN_DIR, e.name, 'design.json'), 'utf8')).id).sort();

const DEMO = 'http://localhost:8080';
/** A step of a suite: a script of Node, its arguments and its environment. `out` is the folder of the suite. */
const step = (script, args = [], env = {}) => ({ script, args, env });
const story = (out, env) => step('scripts/e2e-story.mjs', [DEMO, out], env);

function suites() {
  const all = {};
  // Every design: the layout of its screens, and one page resized many times.
  for (const id of designs()) {
    all[`design-${id}`] = (out) => [
      step('scripts/e2e-layout.mjs', [DEMO, '--design', id], { VP: '360,1440,800x360', LOCALES: 'es-ES', DATA: 'full,stress', OUT: out }),
      story(out, { VP: '', STEPS: 'resize', DESIGNS: id }),
    ];
  }
  // The default design: screens, details and sharing at each width and scheme; then what does not depend on them.
  for (const vp of ['1440', '1024', '768', '420', '360']) {
    for (const scheme of ['light', 'dark']) all[`story-${vp}-${scheme}`] = (out) => [story(out, { VP: vp, SCHEME: scheme, STEPS: 'slides,detail,share', NO_SIZES: '1', NO_WEBSHARE: '1' })];
  }
  all['story-devices'] = (out) => [story(out, { VP: '', STEPS: 'slides,share,touch' })];
  all.pwa = (out) => [step('scripts/pwa-e2e.mjs', ['dist-demo', '--shots', out])];
  const admin = (env) => (out) => [step('scripts/e2e/admin.cjs', [], { OUT: out, ...env })];
  for (const part of ['flows', 'people', 'details']) all[`admin-${part}`] = admin({ ONLY: part });
  for (const part of ['platforms', 'walk']) for (const scheme of ['light', 'dark']) all[`admin-${part}-${scheme}`] = admin({ ONLY: part, SCHEMES: scheme });
  for (const name of ['credentials', 'years', 'home-cards', 'link', 'signin']) all[name] = (out) => [step(`scripts/e2e/${name}.cjs`, [], { OUT: out })];
  return all;
}

/** Waits until a server answers, for half a minute at most. */
async function up(url) {
  for (const end = Date.now() + 30_000; ; await new Promise((r) => setTimeout(r, 100))) {
    try { if ((await fetch(url)).ok) return; } catch { /* not listening yet */ }
    if (Date.now() > end) throw new Error(`nothing answers at ${url}`);
  }
}

async function run(name) {
  const suite = suites()[name];
  if (!suite) { console.error(`Unknown suite: ${name}`); process.exit(2); }
  const out = join('e2e-out', name);
  mkdirSync(out, { recursive: true });
  const log = createWriteStream(join(out, 'log.txt'));
  const servers = [];
  const serve = (folder, port) => servers.push(spawn(process.execPath, ['scripts/serve.mjs', folder, String(port)], { stdio: 'ignore' }));
  process.on('exit', () => servers.forEach((s) => s.kill()));
  if (spawnSync(process.execPath, ['scripts/e2e/fixture.mjs', 'dist-demo', 'dist-admin'], { stdio: 'inherit' }).status !== 0) process.exit(1);
  serve('dist-demo', 8080); serve('dist-admin', 8081);
  await up(DEMO); await up('http://localhost:8081');
  let failed = 0;
  // Every step runs, also after one has failed: a single run tells all that is wrong.
  for (const { script, args, env } of suite(out)) {
    console.log(`\n=== ${script} ${args.join(' ')}`);
    const code = await new Promise((done) => {
      const child = spawn(process.execPath, [script, ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
      for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { process.stdout.write(d); log.write(d); });
      child.on('close', done);
    });
    if (code !== 0) failed++;
  }
  log.end(() => process.exit(failed ? 1 : 0));
}

const [command, name] = process.argv.slice(2);
if (command === 'list') console.log(JSON.stringify(Object.keys(suites()).map((suite) => ({ suite, install: suite === 'signin' }))));
else if (command === 'run' && name) await run(name);
else { console.error('Usage: node scripts/e2e/suites.mjs list | run <suite>'); process.exit(2); }
