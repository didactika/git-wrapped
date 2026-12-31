#!/usr/bin/env node
// End-to-end test of the visual identity in a real browser: sign-in, personal link, language, theme, home and one view of each kind.
//   - Sign-in: no console or CSP errors, no horizontal scroll at 1440, 1024, 768, 420 and 360 px, no word of the headline split
//     and the sign-in card visible without scrolling on a phone.
//   - Personal link: modal dialog with managed focus, inline validation, paste from the clipboard, Escape and focus back.
//   - Language: a menu with full keyboard support. Theme: one button; it applies before the first paint, is remembered and follows the system.
//   - Screens: home, journey, story and administration in light and dark, without errors or horizontal scroll.
// Not part of continuous integration (it needs a browser). It runs in Docker with the Playwright image, on a built site:
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.0-noble node --experimental-strip-types scripts/e2e/brand/brand.ts [site-folder=dist-demo] [--shots folder]
import { appScreens } from './app.ts';
import { browser, failures, log, ok, server } from './context.ts';
import { languageMenu } from './language.ts';
import { linkDialog } from './link-dialog.ts';
import { signIn } from './login.ts';
import { themeButton } from './theme.ts';

await signIn();
await linkDialog();
await languageMenu();
await themeButton();
await appScreens();
ok(
  log.length === 0,
  `no console or CSP errors and no failed requests${log.length ? '\n  ' + [...new Set(log)].join('\n  ') : ''}`,
);
await browser.close();
server.kill();
console.log(failures.length ? `\n${failures.length} checks fail` : '\nAll correct');
process.exit(failures.length ? 1 : 0);
