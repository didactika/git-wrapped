// Browser check of the cards of the year and of the skeletons: every card opens its sheet and gives the focus back with
// Escape and with "back", the grid never leaves a lame row, nothing scrolls sideways, and the page arrives where its
// skeleton already was. Also saves screenshots.
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.1-jammy \
//     sh scripts/e2e/run.sh scripts/e2e/home-cards.ts
import { chromiumFromE2e } from '../utils/playwright.ts';
const chromium = chromiumFromE2e();
import fs from 'node:fs';
import type { Browser, Page } from '../utils/playwright.types.ts';
import { problemList } from '../utils/report.ts';

const BASE = process.env.DEMO_BASE || 'http://localhost:8080';
const OUT = process.env.OUT || 'dist-tmp/home-cards';
const SCHEMES = (process.env.SCHEMES || 'light,dark').split(',');
const WIDTHS = (process.env.WIDTHS || '360,390,420,600,768,850,1024,1440').split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });

const { problems, bad } = problemList('FAIL');

/** Holds every request that matches until it is let go. */
async function gate(page: Page, pattern: string) {
  let open: () => void = () => {};
  const wait = new Promise<void>((r) => {
    open = r;
  });
  await page.route(pattern, async (route) => {
    await wait;
    await route.fallback();
  });
  // The route stays: once open it lets everything through. Removing it here would take away a request still being held.
  return async () => open();
}

const boxes = (page: Page, selectors: string[]) =>
  page.evaluate(
    (list: string[]) =>
      Object.fromEntries(
        list.map((s) => {
          const e = document.querySelector(s);
          if (!e) return [s, null];
          const r = e.getBoundingClientRect();
          return [s, [r.left, r.top + scrollY, r.width, r.height].map(Math.round)];
        }),
      ),
    selectors,
  );

/** How far each block of the page is from where its skeleton was: left, top, width, height. */
function moved(where: string, before: Record<string, number[] | null>, after: Record<string, number[] | null>) {
  const out: string[] = [];
  for (const [key, a] of Object.entries(before)) {
    const b = after[key];
    if (!a || !b) {
      if (b && !a) bad(where, `the skeleton has no ${key}`);
      continue;
    }
    const delta = a.map((v, i) => b[i]! - v);
    out.push(`${key} ${delta.join(',')}`);
    if (delta.some((d) => Math.abs(d) > 8)) bad(where, `${key} moves by ${delta.join(',')}`);
  }
  console.log(`  shift ${where}: ${out.join(' | ')}`);
}

const HOME = [
  '.topbar',
  '.hero-cover',
  '.wrapped-banner',
  '.summary-grid',
  '.summary-tile',
  '.section-head',
  '.timeline',
];
const ADMIN = ['.adm-head', '.adm-head h1', '.notes', '.mine', '.range-bar', '.kpis', '.kpi'];
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function walk(browser: Browser, width: number, scheme: string) {
  const where = `${width}-${scheme}`;
  const context = await browser.newContext({
    viewport: { width, height: width === 1024 ? 768 : 844 },
    colorScheme: scheme,
    locale: 'es-ES',
    hasTouch: width < 600,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors: string[] = [];
  // Service workers are blocked here so that held requests stay held; the page then finds no registration, which is not its fault.
  const note = (m: string) => {
    if (!m.includes("reading 'waiting'")) errors.push(m);
  };
  // The dashboard says how long ago the site was generated. On a demo built a minute ago that text changes, and with it its
  // number of lines, between the visit whose rows are remembered and the one measured: the date is set days back.
  const generatedAt = new Date(Date.now() - 3 * 864e5).toISOString();
  await page.route('**/data/config.json', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), generatedAt } });
  });
  page.on('console', (m) => {
    if (m.type() === 'error') note(m.text());
  });
  page.on('pageerror', (e) => note(e.message));
  try {
    await page.goto(`${BASE}/#/demo/person`);
    await page.waitForSelector('.summary-tile .stat-value');
    await page.waitForTimeout(1500);

    // A second load by somebody already signed in: first the skeleton, then the page.
    const config = await gate(page, '**/data/config.json');
    const person = await gate(page, '**/data/people/demo.json');
    await page.reload();
    await page.waitForSelector('.ghost');
    await config();
    await page.waitForSelector('.home .ghost');
    await page.waitForTimeout(600);
    const before = await boxes(page, HOME);
    if ((await sideways(page)) > 0) bad(where, 'the skeleton scrolls sideways');
    // The window only: a whole-page shot drops the touch screen of the emulation, and the page would then come out smaller.
    await page.screenshot({ path: `${OUT}/skeleton-${where}.png` });
    await person();
    await page.waitForSelector('.summary-tile .stat-value:not(:has(.ghost))');
    await page.waitForSelector('button.summary-tile');
    await page.waitForTimeout(1500);
    moved(where, before, await boxes(page, HOME));
    await page.screenshot({ path: `${OUT}/home-${where}.png` });
    if ((await sideways(page)) > 0) bad(where, 'the home scrolls sideways');

    const rows = await page.evaluate(() => {
      const t: Record<number, number> = {};
      for (const e of document.querySelectorAll<HTMLElement>('.summary-tile'))
        t[e.offsetTop] = (t[e.offsetTop] || 0) + 1;
      return Object.values(t);
    });
    if (new Set(rows).size !== 1) bad(where, `the cards are in rows of ${rows.join('+')}`);

    const count = await page.locator('button.summary-tile').count();
    if (count !== 6) bad(where, `${count} cards can be pressed`);
    for (let i = 0; i < count; i++) {
      const card = page.locator('button.summary-tile').nth(i);
      await card.click();
      await page.locator('.dt-sheet').waitFor();
      await page.waitForTimeout(900);
      if (width === 360 || width === 1440) await page.screenshot({ path: `${OUT}/sheet${i}-${where}.png` });
      const wide = await page.evaluate(() => {
        const s = document.querySelector('.dt-scroll')!;
        return s.scrollWidth - s.clientWidth;
      });
      if (wide > 1) bad(where, `sheet ${i} scrolls sideways by ${wide}`);
      // Down one level and back, then each of the two ways out in turn.
      if (i === 0) await page.keyboard.press('Escape');
      else if (i % 2) await page.goBack();
      else await page.locator('.dt-x').click();
      await page.locator('.dt-layer').waitFor({ state: 'detached' });
      await page.waitForTimeout(200);
      if (
        !(await page.evaluate((n) => document.activeElement === document.querySelectorAll('button.summary-tile')[n], i))
      )
        bad(where, `the focus does not return to card ${i}`);
      if (!page.url().endsWith('#/home')) bad(where, `closing card ${i} left the home: ${page.url()}`);
    }

    // The dashboard of an administrator. Its rows are remembered from one visit to the next, so one visit comes first.
    await page.goto(`${BASE}/#/demo/admin/dashboard`);
    await page.waitForURL((u) => !u.hash.startsWith('#/demo/'));
    await page.waitForSelector('.kpis .kpi-value');
    await page.reload();
    await page.waitForSelector('button.chip');
    await page.waitForTimeout(2000);
    const later = await gate(page, '**/data/config.json');
    await page.reload();
    await page.waitForSelector('.adm .ghost');
    await page.waitForTimeout(400);
    const skel = await boxes(page, ADMIN);
    await page.screenshot({ path: `${OUT}/admin-skeleton-${where}.png` });
    await later();
    await page.waitForSelector('button.chip');
    await page.waitForTimeout(1500);
    const real = await boxes(page, ADMIN);
    await page.screenshot({ path: `${OUT}/admin-${where}.png` });
    // Notices and the own Wrapped come with the data and push the figures down: only their size is compared.
    moved(`admin-${where}`, skel, real);
  } catch (e) {
    bad(where, (e as Error).message.split('\n')[0]);
  }
  for (const e of errors) bad(where, `console: ${e}`);
  await context.close();
  console.log(`done ${where}`);
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const jobs: (() => Promise<void>)[] = [];
  for (const width of WIDTHS) for (const scheme of SCHEMES) jobs.push(() => walk(browser, width, scheme));
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (jobs.length) await jobs.shift()!();
    }),
  );
  await browser.close();
  console.log(problems.length ? `${problems.length} problems` : 'all good');
  process.exit(problems.length ? 1 : 0);
})();
