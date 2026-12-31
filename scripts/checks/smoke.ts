#!/usr/bin/env node
// Smoke test of a served site: opens every screen in a headless browser (Edge or Chrome) and fails if the console
// logs errors or the application never renders. No dependencies, and continuous integration does not run it.
//
//   node scripts/dev/serve.ts dist-demo 8080 &
//   npm run smoke -- http://localhost:8080 "#/" "#/demo/person" "#/demo/admin/sync"
//
// Without addresses it tries sign-in, the home of the demo person, their story and the demo administration.
// BROWSER=<path> picks the browser; otherwise Edge or Chrome are looked for in the usual places.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_HASHES = ['#/', '#/demo/person', '#/demo/person/wrapped/2026', '#/demo/admin', '#/demo/admin/signin'];
const BAD = /Uncaught|TypeError|ReferenceError|SyntaxError|RangeError|Refused to|Failed to load resource|net::ERR_/;

/** Console messages of the page that mean a failure (those of browser extensions are ignored). */
export function consoleErrors(stderr: string): string[] {
  const out: string[] = [];
  for (const line of stderr.split(/\r?\n/)) {
    if (!/:CONSOLE[:(]/.test(line) || line.includes('chrome-extension://')) continue;
    const msg = /"(.*)", source: /.exec(line)?.[1] ?? line;
    if (BAD.test(msg)) out.push(msg);
  }
  return out;
}

/** The application rendered (there is a <main>) and did not stay on the loading or error notice. */
export function rendered(dom: string): boolean {
  return /<main id="main"/.test(dom) && !/class="loading"/.test(dom);
}

export function findBrowser(env = process.env, platform = process.platform) {
  const candidates = [env.BROWSER];
  if (platform === 'win32') {
    for (const base of [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA]) {
      if (!base) continue;
      candidates.push(
        join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      );
    }
  } else if (platform === 'darwin') {
    candidates.push(
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    );
  } else {
    candidates.push(
      '/usr/bin/microsoft-edge',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
    );
  }
  return candidates.find((p) => p && existsSync(p)) ?? null;
}

export function check(browser: string, base: string, hash: string): string[] {
  const dir = mkdtempSync(join(tmpdir(), 'gw-smoke-'));
  try {
    const url = `${base.replace(/\/$/, '')}/${hash.startsWith('#') ? hash : `#${hash}`}`;
    const r = spawnSync(
      browser,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        '--force-prefers-reduced-motion',
        `--user-data-dir=${dir}`,
        '--enable-logging=stderr',
        '--v=0',
        '--virtual-time-budget=8000',
        '--dump-dom',
        url,
      ],
      { encoding: 'utf8', timeout: 90000, maxBuffer: 64 * 1024 * 1024 },
    );
    const problems = consoleErrors(r.stderr ?? '');
    if (!rendered(r.stdout ?? '')) problems.push('the application did not render');
    return problems;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function main() {
  const [base, ...rest] = process.argv.slice(2);
  if (!base || !/^https?:\/\//.test(base)) {
    console.error('Usage: npm run smoke -- <url> [#/route ...]');
    process.exit(2);
  }
  const browser = findBrowser();
  if (!browser) {
    console.error('Neither Edge nor Chrome found. Give one with BROWSER=<path>.');
    process.exit(2);
  }
  let failed = 0;
  for (const h of rest.length ? rest : DEFAULT_HASHES) {
    const problems = check(browser, base, h);
    console.log(`${problems.length ? 'FAIL ' : 'ok   '} ${h}`);
    for (const p of problems) console.log(`       ${p}`);
    if (problems.length) failed++;
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
