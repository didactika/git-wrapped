#!/usr/bin/env node
// End-to-end test of the web as an app, in a real Chromium and with the real security policy of the site:
//   valid and linked manifest, service worker that controls the page, offline shell, nothing personal in Cache Storage
//   (also after signing out), notice and application of a new version, install invitation (Chromium, iOS, Firefox, already installed),
//   a second site under /sub/, colour of the bar, back with hash routes and no console errors or policy violations.
// Continuous integration runs it (scripts/e2e/suites.ts). By hand, in Docker with the Playwright image, on a built site:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -v "<screenshots folder>:/shots" -w /w \
//     mcr.microsoft.com/playwright:v1.49.0-noble node --experimental-strip-types scripts/e2e/pwa/pwa.ts [site-folder=dist-demo] [--shots /shots] [--docs /docs/_assets]
import { appearance } from './appearance.ts';
import { base, docsDir, site } from './config.ts';
import { browser, failures, ok, problems } from './context.ts';
import { documentationScreens } from './docs-screens.ts';
import { installInvitation, installScreens } from './install.ts';
import { start, stop } from './server.ts';
import { manifestAndOffline, personalData } from './shell.ts';
import { subPath } from './subpath.ts';
import { newVersion } from './update.ts';

await start();
console.log(`site ${site} served at ${base} and ${base}sub/`);
await manifestAndOffline();
await personalData();
await newVersion();
await installInvitation();
await installScreens();
await appearance();
await subPath();
if (docsDir) await documentationScreens(docsDir);
await browser.close();
await stop();
ok(
  problems.length === 0,
  `no console or page errors in the whole test${problems.length ? `:\n  - ${[...new Set(problems)].join('\n  - ')}` : ''}`,
);
if (failures.length) {
  console.error(`\n${failures.length} checks fail:\n-  ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\nthe web as an app works end to end');
