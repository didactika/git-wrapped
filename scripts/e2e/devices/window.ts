/** One browser window of one device, with everything that goes wrong in it collected. */
import { join } from 'node:path';
import type { Browser, BrowserContext, ColorScheme, Page } from '../../utils/playwright.types.ts';
import { outside } from './checks.ts';
import { bad, OUT, type Device } from './config.ts';

export interface Win {
  ctx: BrowserContext;
  page: Page;
  tag: string;
  touch: boolean;
  /** Says what has gone wrong since the last time: errors of the page and, unless told not to, what is out of the screen. */
  check: (where: string, layout?: boolean) => Promise<void>;
  shot: (name: string) => Promise<unknown>;
}

export async function open(
  browser: Browser,
  name: string,
  device: Device,
  scheme: ColorScheme = device.scheme,
): Promise<Win> {
  // One pixel for each CSS pixel: the layout is the same and the software engine of CI draws far less.
  const ctx = await browser.newContext({
    ...device.options,
    deviceScaleFactor: 1,
    colorScheme: scheme,
    locale: 'en-US',
  });
  const page = await ctx.newPage();
  const tag = `${name}-${scheme}`;
  const errors: string[] = [];
  page.on('console', (m) => {
    const text = m.text();
    // Safari says that of a key of the viewport that is there for Android and that it ignores, as it must.
    const known = /^Viewport argument key "interactive-widget" not recognized/;
    if (m.type() === 'error' && !known.test(text)) errors.push(`console: ${text}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => {
    // The demo asks GitHub about new accounts; its quota is not what is tested.
    if (r.status() >= 400 && new URL(r.url()).origin !== 'https://api.github.com')
      errors.push(`http ${r.status()}: ${r.url()}`);
  });
  // The demo must not depend on an outside service.
  await page.route('https://api.github.com/**', (r) => r.fulfill({ status: 200, json: {} }));
  return {
    ctx,
    page,
    tag,
    touch: !!device.options.hasTouch,
    async check(where, layout = true) {
      for (const e of errors.splice(0)) bad(`${tag} ${where}`, e);
      if (layout) for (const p of await outside(page)) bad(`${tag} ${where}`, p);
    },
    async shot(name) {
      const before = errors.length;
      await page.screenshot({ path: join(OUT, `${tag}-${name}.png`), caret: 'initial' });
      // To take a screenshot WebKit adds a style of its own, which the policy of the site rightly refuses: what is said of a
      // style while one is taken is that. The same refusal at any other moment is a fault.
      await page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
      const during = errors.splice(before);
      errors.push(...during.filter((e) => !e.startsWith('console: Refused to apply a stylesheet')));
    },
  };
}
