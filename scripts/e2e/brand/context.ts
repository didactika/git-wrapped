/** The command line, the copy of the site, the browser and what every section does with them. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { BrowserContext, ContextOptions, Page } from '../../utils/playwright.types.ts';
import { chromiumFromVolume } from '../../utils/playwright.ts';
import { checkList } from '../../utils/report.ts';
import { startServer } from '../../utils/server.ts';
import { sleep } from '../../utils/wait.ts';

const args = process.argv.slice(2);
const shotsAt = args.includes('--shots') ? resolve(args[args.indexOf('--shots') + 1]!) : null;
const site = resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots') ?? 'dist-demo');
const chromium = chromiumFromVolume();
if (shotsAt) mkdirSync(shotsAt, { recursive: true });

// A copy of the site as a real instance with an example person: its login also offers two providers and the personal link,
// which a demonstration site does not have.
const copy = mkdtempSync(join(tmpdir(), 'wrapped-site-'));
cpSync(site, copy, { recursive: true });
const cfgPath = join(copy, 'data', 'config.json');
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
cfg.demo = false;
cfg.auth = {
  providers: [
    { type: 'github', clientId: 'x', proxy: 'https://proxy.example' },
    { type: 'gitlab', host: 'gitlab.example.com', clientId: 'y' },
  ],
};
writeFileSync(cfgPath, JSON.stringify(cfg));
// Outside a demonstration the page asks for the state of the credentials; this copy has none to report.
writeFileSync(join(copy, 'data', 'credentials.json'), 'null');

const port = 8098;
export const base = `http://localhost:${port}/`;
export const server = startServer(copy, port);
await sleep(800);

export const { failures, ok } = checkList();
export const browser = await chromium.launch({
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
export const SIZES: [number, number][] = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [420, 860],
  [360, 640],
];
export const log: string[] = [];
export const watch = (page: Page, tag: string) => {
  page.on('console', (m) => {
    if (tag.startsWith('link') && /status of 404/.test(m.text())) return;
    if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver|GPU stall|WebGL/.test(m.text())))
      log.push(`${tag} ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => log.push(`${tag} pageerror: ${e.message}`));
  page.on('requestfailed', (r) => {
    if (!/theme-init|favicon/.test(r.url())) log.push(`${tag} request failed: ${r.url()}`);
  });
};
export const hscroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
export const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
export const snap = async (page: Page, name: string) => {
  if (shotsAt)
    await page.screenshot({ path: join(shotsAt, `${name}.png`), fullPage: !/^(login|link|menu)/.test(name) });
};
export const fresh = async (
  opts: ContextOptions & { tag?: string } = {},
): Promise<{ ctx: BrowserContext; page: Page }> => {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'es-ES',
    colorScheme: 'light',
    permissions: ['clipboard-read', 'clipboard-write'],
    ...opts,
  });
  const page = await ctx.newPage();
  watch(page, opts.tag ?? '');
  return { ctx, page };
};

