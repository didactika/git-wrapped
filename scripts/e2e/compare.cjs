// Browser check of Journey > Compare years with five years of very different sizes: whatever is changed, and while it is
// changing, every bar, line and dot stays inside the box of its chart, the two sides never show the same year, and each side
// keeps its own colour. Also saves screenshots.
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.1-jammy \
//     sh scripts/e2e/run.sh scripts/e2e/compare.cjs
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.DEMO_BASE || 'http://localhost:8080';
const OUT = process.env.OUT || 'dist-tmp/compare';
const WIDTHS = (process.env.WIDTHS || '1440,768,390').split(',').map(Number);
const SCHEMES = (process.env.SCHEMES || 'light,dark').split(',');
/** Size of each year against the one it is copied from: far apart, so that a bar drawn with the previous scale would stand out. */
const YEARS = { 2022: 0.02, 2023: 6, 2024: 0.3, 2025: 1, 2026: 0.1 };
fs.mkdirSync(OUT, { recursive: true });

const problems = [];
const bad = (where, what) => {
  problems.push(`${where}: ${what}`);
  console.log(`  FAIL ${where}: ${what}`);
};

function scaled(value, f) {
  if (typeof value === 'number') return Math.round(value * f);
  if (Array.isArray(value)) return value.map((v) => scaled(v, f));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        /login|name|date|month|pct|Pct|hour$/i.test(k) && typeof v !== 'object' ? v : scaled(v, f),
      ]),
    );
  return value;
}

/** The light file of the person with the five years listed. */
function fiveYears(light, only) {
  const { summary } = light.years[light.years.length - 1];
  const years = Object.keys(YEARS)
    .filter((y) => !only || only.includes(y))
    .map((y) => ({
      key: y,
      year: Number(y),
      start: `${y}-01-01`,
      end: `${y}-12-31`,
      file: `demo/${y}.json`,
      summary: { ...summary, key: y, year: y, start: `${y}-01-01`, end: `${y}-12-31` },
    }));
  return { ...light, current: years[years.length - 1].key, years };
}

/** The Wrapped of one of them, made from that of 2025. */
function oneYear(source, year) {
  const b = JSON.parse(JSON.stringify(source).replaceAll('2025-', `${year}-`));
  for (const key of Object.keys(b.stats))
    if (/^(volume|calendar|rhythm|streak)/.test(key)) b.stats[key] = scaled(b.stats[key], YEARS[year]);
  b.period = { ...b.period, label: year, start: `${year}-01-01`, end: `${year}-12-31` };
  return b;
}

/** Watches every drawn shape on each frame and keeps what left the box of its chart. */
const WATCH = () => {
  window.__out = [];
  window.__frames = 0;
  const look = () => {
    window.__frames++;
    for (const plot of document.querySelectorAll('.jx-compare .jx-plot')) {
      const box = plot.getBoundingClientRect();
      for (const el of plot.querySelectorAll('.jx-bar, .jx-stroke, .jx-dot')) {
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const over = Math.max(box.top - r.top, r.bottom - box.bottom, box.left - r.left, r.right - box.right);
        if (over > 3 && window.__out.length < 8)
          window.__out.push(
            `${plot.getAttribute('aria-label')}: ${el.getAttribute('class')} ${Math.round(over)} px outside`,
          );
      }
    }
    for (const i of document.querySelectorAll('.jx-compare .jx-meter > i')) {
      if (
        i.getBoundingClientRect().width > i.parentElement.getBoundingClientRect().width + 1 &&
        window.__out.length < 8
      )
        window.__out.push('meter wider than its track');
    }
    window.__raf = requestAnimationFrame(look);
  };
  window.__raf = requestAnimationFrame(look);
};

const state = (page) =>
  page.evaluate(() => {
    const sides = [...document.querySelectorAll('.jx-cmp-who')];
    return {
      picked: sides.map((s) => s.querySelector('[aria-pressed="true"]')?.textContent),
      colours: sides.map((s) => getComputedStyle(s).borderLeftColor),
      numbers: [...document.querySelectorAll('.jx-cmp-num b')].map((b) => getComputedStyle(b).color),
      scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

async function open(browser, width, scheme, only) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 600 ? 780 : 900 },
    colorScheme: scheme,
    locale: 'en-US',
    isMobile: width < 600,
    hasTouch: width < 600,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  // The five years are put in place of the data of the demo; a service worker would answer before the test could.
  await page.addInitScript(() => {
    delete Navigator.prototype.serviceWorker;
  });
  await page.route('**/data/people/demo.json', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: fiveYears(await res.json(), only) });
  });
  await page.route('**/data/people/demo/*.json', async (route) => {
    const source = await page.request.get(`${BASE}/data/people/demo/2025.json`);
    await route.fulfill({
      response: source,
      json: oneYear(await source.json(), /(\d{4})\.json/.exec(route.request().url())[1]),
    });
  });
  await page.goto(`${BASE}/#/demo/person/journey`);
  await page.waitForSelector('main#main .jx-panel', { timeout: 30000 });
  return { ctx, page, errors };
}

(async () => {
  const browser = await chromium.launch();
  for (const width of WIDTHS)
    for (const scheme of SCHEMES) {
      const tag = `${width}-${scheme}`;
      console.log(`== ${tag}`);
      const { ctx, page, errors } = await open(browser, width, scheme);
      await page.getByRole('tab', { name: /compare/i }).click();
      await page.waitForSelector('.jx-compare .jx-plot svg');
      await page.evaluate(WATCH);
      const check = async (where) => {
        const out = await page.evaluate(() => window.__out.splice(0));
        for (const o of out) bad(`${tag} ${where}`, o);
        const s = await state(page);
        if (s.picked[0] === s.picked[1]) bad(`${tag} ${where}`, `both sides show ${s.picked[0]}`);
        if (s.colours[0] === s.colours[1]) bad(`${tag} ${where}`, 'both sides have the same colour');
        if (s.numbers[0] !== s.colours[0] || s.numbers[1] !== s.colours[1])
          bad(`${tag} ${where}`, 'the figures do not have the colour of their side');
        if (s.scroll > 1) bad(`${tag} ${where}`, `the page scrolls sideways by ${s.scroll} px`);
        return s;
      };
      await page.waitForTimeout(900);
      const first = await check('first view');
      if (first.picked.join() !== '2025,2026')
        bad(tag, `the first pair is ${first.picked.join(' and ')}, not the two latest years`);
      await page.screenshot({ path: path.join(OUT, `${tag}-first.png`), fullPage: true });
      const pick = (side, year) =>
        page.locator('.jx-cmp-who').nth(side).getByRole('button', { name: year, exact: true }).click();
      const all = Object.keys(YEARS);
      // One change at a time, with the animation watched to its end.
      for (const side of [0, 1])
        for (const year of all) {
          await pick(side, year);
          await page.waitForTimeout(700);
          await check(`side ${side + 1} to ${year}`);
        }
      // Quickly, one over another, and swapping in between.
      for (let i = 0; i < 24; i++) {
        await pick(i % 2, all[(i * 3 + 1) % all.length]);
        await page.waitForTimeout(60);
        if (i % 5 === 4) await page.locator('.jx-cmp-pick > .btn').click();
      }
      await page.waitForTimeout(900);
      await check('quick changes');
      // Taking the year of the other side swaps the two.
      const before = (await state(page)).picked;
      await pick(0, before[1]);
      await page.waitForTimeout(700);
      const after = await check('taking the year of the other side');
      if (after.picked.join() !== [before[1], before[0]].join())
        bad(tag, `taking the other year gave ${after.picked.join()} from ${before.join()}`);
      await pick(0, '2023');
      await pick(1, '2022');
      await page.waitForTimeout(120);
      await page.screenshot({ path: path.join(OUT, `${tag}-changing.png`), fullPage: true });
      await page.waitForTimeout(900);
      await check('largest against smallest');
      await page.screenshot({ path: path.join(OUT, `${tag}-settled.png`), fullPage: true });
      console.log(`  ${await page.evaluate(() => window.__frames)} frames watched`);
      for (const e of errors) bad(tag, `console: ${e}`);
      await ctx.close();
      // With a single year there is nothing to compare, and the tab says so.
      const one = await open(browser, width, scheme, ['2026']);
      await one.page.getByRole('tab', { name: /compare/i }).click();
      await one.page.waitForTimeout(500);
      if (await one.page.locator('.jx-compare').count()) bad(tag, 'one single year is still compared');
      if (!(await one.page.getByText('There is only one year').count())) bad(tag, 'one single year is not explained');
      await one.page.screenshot({ path: path.join(OUT, `${tag}-one-year.png`), fullPage: true });
      for (const e of one.errors) bad(tag, `console: ${e}`);
      await one.ctx.close();
    }
  await browser.close();
  if (problems.length) {
    console.log(`\n${problems.length} problems`);
    process.exit(1);
  }
  console.log('\nno problems');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
