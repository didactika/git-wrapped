// Where each kind of script takes Playwright from.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './paths.ts';
import type { BrowserType, ContextOptions } from './playwright.types.ts';

/** From the folder of the package: PW_MODULE, or the global installation of the Playwright image. */
export async function chromiumFromModule(): Promise<BrowserType> {
  const folder = process.env.PW_MODULE ?? '/usr/local/lib/node_modules/playwright';
  const playwright = await import(pathToFileURL(join(folder, 'index.mjs')).href);
  return (playwright.default ?? playwright).chromium;
}

/** Resolved from the volume of the browsers (/pw) or from the repository. */
export function chromiumFromVolume(): BrowserType {
  const require = createRequire(import.meta.url);
  return require(require.resolve('playwright', { paths: ['/pw', ROOT] })).chromium;
}

/** As the browser tests of CI resolve it: the pinned package of scripts/e2e, or NODE_PATH. */
export function chromiumFromE2e(): BrowserType {
  return createRequire(join(ROOT, 'scripts/e2e/package.json'))('playwright').chromium;
}

/** Every engine of the pinned package of scripts/e2e, with its descriptions of phones and tablets. */
export function playwrightFromE2e(): {
  chromium: BrowserType;
  webkit: BrowserType;
  firefox: BrowserType;
  devices: Record<string, ContextOptions>;
} {
  return createRequire(join(ROOT, 'scripts/e2e/package.json'))('playwright');
}
