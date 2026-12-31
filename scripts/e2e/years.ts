// Browser check of the home, the journey and the comparison with none, one, five, twelve and twenty-five published years:
// nothing scrolls sideways, the greeting never runs into the scene, only the year files that are needed are asked for and the
// console stays clean. Also saves a screenshot of each state. The years are made from the synthetic demo.
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.1-jammy \
//     sh scripts/e2e/run.sh scripts/e2e/years.ts
import { chromiumFromE2e } from '../utils/playwright.ts';
const chromium = chromiumFromE2e();
import fs from 'node:fs';
import type { Browser, Page } from '../utils/playwright.types.ts';
import { problemList } from '../utils/report.ts';
import { scaled } from '../utils/years.ts';

const BASE = process.env.DEMO_BASE || 'http://localhost:8080';
const OUT = process.env.OUT || 'dist-tmp/years';
const WIDTHS = (process.env.WIDTHS || '1440,1024,768,420,360').split(',').map(Number);
const SCHEMES = (process.env.SCHEMES || 'light,dark').split(',');
const COUNTS = (process.env.COUNTS || '0,1,5,12,25').split(',').map(Number);
fs.mkdirSync(OUT, { recursive: true });

const { problems, bad } = problemList('FAIL');

/** How big each year is against the one it is copied from. */
const size = (year: number): number => [1, 0.55, 2.1, 0.3, 1.4, 0.8][year % 6]!;

/** The light file with `n` years ending in the latest of the demo. */
function lightWith(light: any, n: number) {
  if (!n) return { ...light, current: null, years: [], next: { year: 2027, date: '2028-01-01' }, preview: undefined };
  const source = light.years[light.years.length - 1];
  const last = source.year;
  const years = Array.from({ length: n }, (_, i) => {
    const year = last - n + 1 + i;
    const s = source.summary;
    const f = size(year);
    const summary = {
      ...s,
      key: String(year),
      year: String(year),
      start: `${year}-01-01`,
      end: `${year}-12-31`,
      commits: Math.round(s.commits * f),
      additions: Math.round(s.additions * f),
      deletions: Math.round(s.deletions * f),
      days: s.days.map((d: number) => Math.round(d * f)),
    };
    return { key: String(year), year, start: summary.start, end: summary.end, file: `demo/${year}.json`, summary };
  });
  return { ...light, current: years[years.length - 1].key, years };
}

function oneYear(source: unknown, sourceYear: number, year: number) {
  const b = JSON.parse(JSON.stringify(source).replaceAll(`${sourceYear}-`, `${year}-`));
  const f = size(year);
  for (const key of Object.keys(b.stats)) if (/^(volume|calendar)/.test(key)) b.stats[key] = scaled(b.stats[key], f);
  b.period = { ...b.period, label: String(year), start: `${year}-01-01`, end: `${year}-12-31` };
  return b;
}

interface Data {
  config: any;
  sourceYear: number;
  bundle: unknown;
  light: (n: number) => any;
}

async function setUp(
  browser: Browser,
  data: Data,
  n: number,
  width: number,
  scheme: string,
  asked: number[],
  errors: string[],
) {
  const height = width === 1024 ? 768 : width < 600 ? 780 : 900;
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: scheme,
    locale: 'es-ES',
    hasTouch: width < 600,
  });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(`request failed ${r.url()}`));
  await page.route('**/data/config.json', (r) =>
    r.fulfill({ json: n ? data.config : { ...data.config, years: { open: [], automaticFrom: 2027, closed: [] } } }),
  );
  await page.route('**/data/people/demo.json', (r) => r.fulfill({ json: data.light(n) }));
  await page.route('**/data/people/demo/*.json', (r) => {
    const year = Number(/(\d{4})\.json/.exec(r.request().url())![1]);
    asked.push(year);
    return r.fulfill({ json: oneYear(data.bundle, data.sourceYear, year) });
  });
  return { context, page };
}

/** Whether the page scrolls sideways, and anything that sticks out of the window without a box that scrolls it. */
const overflow = (page: Page) =>
  page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const out: string[] = [];
    if (document.documentElement.scrollWidth > w) out.push(`page is ${document.documentElement.scrollWidth} wide`);
    const scrolls = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement)
        if (getComputedStyle(p).overflowX !== 'visible' && p !== document.body) return true;
      return false;
    };
    for (const el of document.querySelectorAll('main *')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > w + 1 && !scrolls(el)) {
        out.push(`${el.tagName}.${el.getAttribute('class')} ends at ${Math.round(r.right)}`);
        break;
      }
    }
    // Text or a button cut off by the rounded box of the cover.
    for (const box of document.querySelectorAll('.hero-cover')) {
      const edge = box.getBoundingClientRect().right;
      for (const el of box.querySelectorAll('.hero-copy *'))
        if (el.getBoundingClientRect().right > edge + 1) {
          out.push(`cut in the cover: ${el.tagName}.${el.getAttribute('class')}`);
          break;
        }
    }
    return out;
  });

async function shot(page: Page, name: string) {
  // Past the entrance animations and the counters.
  await page.waitForTimeout(1500);
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  const view = page.viewportSize()!;
  // The whole page at once, so that what waits to be on screen is drawn.
  await page.setViewportSize({ width: view.width, height: Math.min(full, 9000) });
  await page.waitForTimeout(1400);
  for (const what of await overflow(page)) bad(name, what);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.setViewportSize(view);
}

async function walk(browser: Browser, data: Data, n: number, width: number, scheme: string) {
  const where = `${n}y-${width}-${scheme}`;
  const asked: number[] = [];
  const errors: string[] = [];
  const { context, page } = await setUp(browser, data, n, width, scheme, asked, errors);
  try {
    await page.goto(`${BASE}/#/demo/person`);
    await page.waitForSelector('#home-h');
    await page.waitForSelector(n ? '.wrapped-banner' : '.welcome');
    await page.waitForTimeout(400);
    if (asked.length !== (n ? 1 : 0)) bad(where, `the home asked for ${asked.length} year files`);
    if (n) {
      const ran = await page.evaluate(() => {
        const text = document.querySelector('.hero-copy')!.getBoundingClientRect();
        const scene = document.querySelector('.hero-cover .scene')!.getBoundingClientRect();
        return (
          text.right > scene.left + 1 &&
          text.left < scene.right - 1 &&
          text.bottom > scene.top + 1 &&
          text.top < scene.bottom - 1
        );
      });
      if (ran) bad(where, 'the greeting and the scene overlap');
    } else {
      for (const href of ['#/wrapped', '#/journey'])
        if (await page.locator(`main a[href^="${href}"]`).count()) bad(where, `the welcome links to ${href}`);
    }
    const picker = await page.locator('.hero-copy .chips, .hero-copy .year-select').count();
    if (picker !== (n > 1 ? 1 : 0)) bad(where, `home has ${picker} year selectors`);
    if (await page.locator('#update').count()) bad(where, 'a demonstration shows the update card');
    if (n > 1) {
      // The current year is whole and first; up to five years also fit whole on a wide screen.
      const cut = await page.evaluate(() => {
        const box = document.querySelector('.timeline')!.getBoundingClientRect();
        return [...document.querySelectorAll('.year-card')].map((c) => {
          const r = c.getBoundingClientRect();
          return r.left < box.left - 1 || r.right > box.right + 1;
        });
      });
      if (
        cut[0] ||
        !(await page
          .locator('.year-card')
          .first()
          .evaluate((c) => c.classList.contains('is-current')))
      )
        bad(where, 'the current year is not whole and first in the timeline');
      if (width >= 1440 && n <= 5 && cut.some(Boolean)) bad(where, 'a year is cut in the timeline');
    }
    await shot(page, `home-${where}`);

    if (n > 1) {
      const before = asked.length;
      const old = String(data.sourceYear - n + 1);
      if (await page.locator('.hero-copy .year-select').count())
        await page.selectOption('.hero-copy .year-select', old);
      else await page.locator('.hero-copy .chip', { hasText: old }).click();
      // A locator: waitForFunction would need the eval that the policy of the site forbids.
      await page.locator('.wb-year', { hasText: old }).waitFor();
      if (asked.length !== before + 1) bad(where, `choosing a year asked for ${asked.length - before} files`);
    }

    const loaded = asked.length;
    await page.goto(`${BASE}/#/journey`);
    await page.waitForSelector(n ? '.jx-kpis' : '.welcome');
    const tabs = await page.locator('[role="tab"]').count();
    if (tabs !== (n > 1 ? 2 : 0)) bad(where, `journey has ${tabs} tabs`);
    await shot(page, `journey-${where}`);
    if (asked.length !== loaded) bad(where, `the journey asked for ${asked.length - loaded} more year files`);

    if (n > 1) {
      await page.locator('[role="tab"]').nth(1).click();
      await page.waitForSelector('.jx-compare');
      await shot(page, `compare-${where}`);
      if (asked.length !== loaded) bad(where, 'the comparison asked for year files');
    }
    if (n > 5 && width < 1100) {
      await page.locator('[role="tab"]').nth(0).click();
      await page.locator('.jx-yearsbtn').click();
      await page.waitForSelector('[role="dialog"], .jx-drawer');
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/filters-${where}.png` });
    }
  } catch (e) {
    bad(where, (e as Error).message.split('\n')[0]);
  }
  for (const e of errors) bad(where, `console: ${e}`);
  await context.close();
  console.log(`done ${where}`);
}

/** The welcome of an administrator, with the way to the years and to their own preview. */
async function welcomeAdmin(browser: Browser, data: Data, width: number, scheme: string) {
  const where = `admin-${width}-${scheme}`;
  const asked: number[] = [];
  const errors: string[] = [];
  const light = data.light(0);
  const source = data.light(1).years[0];
  const { context, page } = await setUp(
    browser,
    { ...data, light: () => ({ ...light, preview: [source] }) },
    0,
    width,
    scheme,
    asked,
    errors,
  );
  await page.goto(`${BASE}/#/demo/admin/dashboard`);
  // The demo address makes the session and then leaves; going on before that would lose it under load.
  await page.waitForURL((u) => !u.hash.startsWith('#/demo/'));
  await page.goto(`${BASE}/#/home`);
  await page.waitForSelector('.welcome-actions');
  if ((await page.locator('.welcome-actions a').count()) !== 2) bad(where, 'the administrator does not get both ways');
  await shot(page, `welcome-${where}`);
  for (const e of errors) bad(where, `console: ${e}`);
  await context.close();
}

(async () => {
  const get = async (p: string): Promise<any> => (await fetch(`${BASE}/data/${p}`)).json();
  const config = await get('config.json');
  const light = await get('people/demo.json');
  const sourceYear = light.years[light.years.length - 1].year;
  const data = {
    config,
    sourceYear,
    bundle: await get(`people/demo/${sourceYear}.json`),
    light: (n: number) => lightWith(light, n),
  };
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const jobs: (() => Promise<void>)[] = [];
  for (const n of COUNTS)
    for (const width of WIDTHS) for (const scheme of SCHEMES) jobs.push(() => walk(browser, data, n, width, scheme));
  if (COUNTS.includes(0))
    for (const width of [1440, 360])
      for (const scheme of SCHEMES)
        jobs.push(() =>
          welcomeAdmin(browser, data, width, scheme).catch((e) => bad(`admin-${width}`, e.message.split('\n')[0])),
        );
  const workers = Number(process.env.WORKERS || 4);
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (jobs.length) await jobs.shift()!();
    }),
  );
  await browser.close();
  console.log(problems.length ? `${problems.length} problems` : 'all good');
  process.exit(problems.length ? 1 : 0);
})();
