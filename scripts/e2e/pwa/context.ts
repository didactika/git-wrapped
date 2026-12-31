/** The browser of the test and what every section does with it. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, ContextOptions, Page, ScreenshotOptions } from '../../utils/playwright.types.ts';
import { chromiumFromVolume } from '../../utils/playwright.ts';
import { checkList } from '../../utils/report.ts';
import { base, shotsDir } from './config.ts';

export const { failures, ok } = checkList();
export const browser = await chromiumFromVolume().launch({ args: ['--no-sandbox'] });
/** Console and page errors of every page. */
export const problems: string[] = [];
let quiet = false;
/** While the server is stopped on purpose, the errors of the pages are expected. */
export const setQuiet = (value: boolean): void => {
  quiet = value;
};
const SPY = `(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push([e.violatedDirective, e.blockedURI, e.sourceFile, e.lineNumber].join(' '))); })()`;

export async function open(o: ContextOptions = {}, label = 'page'): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'allow', ...o });
  await ctx.addInitScript(SPY);
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' && !quiet) problems.push(`${label}: console: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => {
    if (!quiet) problems.push(`${label}: page error: ${e.message.slice(0, 200)}`);
  });
  return { ctx, page };
}
export const csp = async (page: Page, label: string) => {
  const v = await page.evaluate(() => window.__csp ?? []).catch(() => []);
  ok(v.length === 0, `${label}: no security policy violations${v.length ? ` (${v.join(' | ')})` : ''}`);
};
export const cacheEntries = (page: Page) =>
  page.evaluate(async () => {
    const out: [string, string][] = [];
    for (const n of await caches.keys()) {
      const c = await caches.open(n);
      for (const r of await c.keys()) out.push([n, new URL(r.url).pathname]);
    }
    return out;
  });
export const cacheNames = (page: Page) => page.evaluate(() => caches.keys());
export const ready = (page: Page) =>
  page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    return r.scope;
  });
export const demo = async (page: Page, to = base) => {
  await page.goto(`${to}#/demo/person`);
  await page.waitForSelector('#home-h', { timeout: 15000 });
};
export const SIGNOUT = 'button[aria-label="Sign out"], button[aria-label="Cerrar sesión"]';
export const BIP = `(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.__prompted = (window.__prompted || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); })()`;
export const PRIVATE = /\/data\/(?!config\.json$)|\.enc$|\/data$/;

export const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
export const FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0';

export async function toWebp(png: Buffer): Promise<Buffer> {
  const p = await (await browser.newContext()).newPage();
  const b64 = await p.evaluate(async (s) => {
    const img = new Image();
    img.src = `data:image/png;base64,${s}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.92).split(',')[1];
  }, png.toString('base64'));
  await p.context().close();
  return Buffer.from(b64, 'base64');
}
export async function shot(page: Page, name: string, o: ScreenshotOptions = {}): Promise<Buffer> {
  const png = await page.screenshot(o);
  if (shotsDir) writeFileSync(join(shotsDir, `${name}.png`), png);
  return png;
}

