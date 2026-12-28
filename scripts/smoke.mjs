#!/usr/bin/env node
// Prueba de humo del sitio ya servido: abre cada pantalla en un navegador sin cabeza (Edge o Chrome) y falla si la consola
// registra errores o si la aplicación no llega a pintarse. No necesita dependencias, y la integración continua no lo ejecuta.
//
//   node scripts/serve.mjs dist-demo 8080 &
//   npm run smoke -- http://localhost:8080 "#/" "#/demo/person" "#/demo/admin/sync"
//
// Sin direcciones, prueba el acceso, la portada de la persona demo, su historia y la administración demo.
// Con BROWSER=<ruta> se elige el navegador; si no, se busca Edge o Chrome en los sitios habituales.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_HASHES = ['#/', '#/demo/person', '#/demo/person/wrapped/2026', '#/demo/admin', '#/demo/admin/signin'];
const BAD = /Uncaught|TypeError|ReferenceError|SyntaxError|RangeError|Refused to|Failed to load resource|net::ERR_/;

/** Mensajes de consola de la página que indican un fallo (se ignoran los de extensiones del navegador). */
export function consoleErrors(stderr) {
  const out = [];
  for (const line of stderr.split(/\r?\n/)) {
    if (!/:CONSOLE[:(]/.test(line) || line.includes('chrome-extension://')) continue;
    const msg = /"(.*)", source: /.exec(line)?.[1] ?? line;
    if (BAD.test(msg)) out.push(msg);
  }
  return out;
}

/** La aplicación se pintó (hay un <main>) y no se quedó en el aviso de carga o de error. */
export function rendered(dom) {
  return /<main id="main"/.test(dom) && !/class="loading"/.test(dom);
}

export function findBrowser(env = process.env, platform = process.platform) {
  const candidates = [env.BROWSER];
  if (platform === 'win32') {
    for (const base of [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA]) {
      if (!base) continue;
      candidates.push(join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  } else if (platform === 'darwin') {
    candidates.push('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  } else {
    candidates.push('/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  }
  return candidates.find((p) => p && existsSync(p)) ?? null;
}

export function check(browser, base, hash) {
  const dir = mkdtempSync(join(tmpdir(), 'gw-smoke-'));
  try {
    const url = `${base.replace(/\/$/, '')}/${hash.startsWith('#') ? hash : `#${hash}`}`;
    const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--force-prefers-reduced-motion', `--user-data-dir=${dir}`,
      '--enable-logging=stderr', '--v=0', '--virtual-time-budget=8000', '--dump-dom', url], { encoding: 'utf8', timeout: 90000, maxBuffer: 64 * 1024 * 1024 });
    const problems = consoleErrors(r.stderr ?? '');
    if (!rendered(r.stdout ?? '')) problems.push('la aplicación no se pintó');
    return problems;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

function main() {
  const [base, ...rest] = process.argv.slice(2);
  if (!base || !/^https?:\/\//.test(base)) { console.error('Uso: npm run smoke -- <url> [#/ruta ...]'); process.exit(2); }
  const browser = findBrowser();
  if (!browser) { console.error('No encuentro Edge ni Chrome. Indique uno con BROWSER=<ruta>.'); process.exit(2); }
  let failed = 0;
  for (const h of rest.length ? rest : DEFAULT_HASHES) {
    const problems = check(browser, base, h);
    console.log(`${problems.length ? 'FALLA' : 'ok   '} ${h}`);
    for (const p of problems) console.log(`       ${p}`);
    if (problems.length) failed++;
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
