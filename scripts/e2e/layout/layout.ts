#!/usr/bin/env node
// Measures the layout of every screen of the story, design by design: no text is covered or crossed by a figure, a card,
// a control or another text, nothing leaves the stage, and from 900 px the side panel, opened on every screen, covers nothing
// and leaves a screen that measures as well as the whole one. Runs on the demonstration site, in which the years it has no data
// for are its last one under another number.
//
//   node scripts/dev/serve.ts dist-demo 8080 &
//   PW_MODULE=/path/to/node_modules/playwright node scripts/e2e/layout/layout.ts http://localhost:8080 --design classic
//
// Each design is walked with three sets of data: full (the demonstration), sparse (much of it missing) and stress (big
// figures, long names, 40 badges, half of them not earned).
// Options (environment): YEARS=2026  VP=360,390,420,768,1024,1440,800x360,667x375  LOCALES=en-GB,es-ES  DATA=full,sparse,stress
// JOBS=3  OUT=folder for a screenshot of each screen with problems. A width alone takes its usual height; a height of 500 or less is a phone on its side.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { envList as list } from '../../utils/args.ts';
import type { Browser } from '../../utils/playwright.types.ts';
import { chromiumFromModule } from '../../utils/playwright.ts';
import { change } from './data.ts';
import { measure, underPanel } from './measure.ts';
const [base, flag, design = 'classic'] = process.argv.slice(2);
if (!base || (flag && flag !== '--design') || !/^[a-z][a-z0-9-]*$/.test(design)) {
  console.error('Usage: node scripts/e2e/layout/layout.ts <url> [--design <name>]');
  process.exit(2);
}
const chromium = await chromiumFromModule();

const HEIGHTS: Record<number, number> = { 360: 740, 390: 844, 420: 844, 768: 1024, 1024: 768, 1440: 900 };
const DEMO = [2023, 2024, 2025, 2026];
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const problems: string[] = [];
let seen = 0;
type Size = [number, number];
type Job = [Size, string, number, string, string?];

async function walk([width, height]: Size, locale: string, year: number, set: string, only?: string): Promise<void> {
  const mobile = width < 700 || height <= 500;
  // The policy of the site refuses added style tags; it is bypassed for the measuring sheet only.
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    locale,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    bypassCSP: true,
  });
  await context.route(/\/data\/people\/demo\/\d+\.json/, async (route) => {
    const res = await route.fetch({
      url: route
        .request()
        .url()
        .replace(`/${year}.json`, DEMO.includes(year) ? `/${year}.json` : '/2026.json'),
    });
    const data = JSON.parse(DEMO.includes(year) ? await res.text() : (await res.text()).replace(/2026/g, String(year)));
    change(data, set);
    await route.fulfill({ response: res, json: data });
  });
  const page = await context.newPage();
  await page.goto(`${base}/?design=${design}#/demo/person/wrapped/${year}`);
  await page.waitForSelector('.stage .slide', { timeout: 90000 });
  await page.addStyleTag({
    content:
      '.stage *{pointer-events:auto!important;transition:none!important}.stage::before,.stage::after,.stage .bgfx,.stage .bgfx *,' +
      '.stage .pane,.stage .dial .mid{pointer-events:none!important}' +
      '.stage .toast,.stage .cap{display:none}.stage .dt-side,.stage .dt-side *{pointer-events:none!important}',
  });
  await page.waitForTimeout(400);
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.stage .slide')].map((s) =>
      [...s.classList].find((c) => c.startsWith('sl-'))!.slice(3),
    ),
  );
  await page.locator('.player').focus();
  for (const [i, id] of ids.entries()) {
    if (i) await page.keyboard.press('ArrowRight');
    if (only && id !== only) continue;
    await page.waitForTimeout(250);
    const on = await page.evaluate(() => document.querySelector<HTMLElement>('.stage .slide.on')!.className);
    if (!on.includes(`sl-${id}`)) {
      problems.push(`${year} ${width}x${height} ${locale}: could not reach ${id}`);
      break;
    }
    seen++;
    const found = await page.evaluate(measure);
    if (width >= 900 && !mobile) {
      await page.keyboard.press('s');
      await page.waitForSelector('.dt-side .dt-sheet', { timeout: 30000 });
      // The screen recomposes and its large texts are fitted again once the panel is in.
      await page.waitForTimeout(700);
      found.push(...(await page.evaluate(underPanel)));
      // The screen recomposed beside the panel is measured as the whole one was.
      found.push(...(await page.evaluate(measure)).map((p) => `with the side panel: ${p}`));
      await page.keyboard.press('Escape');
      await page.waitForSelector('.dt-side .dt-sheet', { state: 'detached', timeout: 30000 });
      await page.locator('.player').focus();
      await page.waitForTimeout(600);
    }
    if (found.length && process.env.OUT) {
      mkdirSync(process.env.OUT, { recursive: true });
      await page.screenshot({
        path: join(process.env.OUT, `${design}-${year}-${width}x${height}-${locale}-${set}-${id}.png`),
      });
    }
    for (const p of found) problems.push(`${year} ${width}x${height} ${locale} ${id} (${set}): ${p}`);
  }
  await context.close();
}

const jobs: Job[] = [];
const sizes = list('VP', '360,390,420,768,1024,1440,800x360,667x375').map((v) => {
  const [w, h] = v.split('x').map(Number) as [number, number?];
  return [w, h ?? HEIGHTS[w] ?? 900] as Size;
});
for (const locale of list('LOCALES', 'en-GB,es-ES'))
  for (const size of sizes) {
    for (const year of list('YEARS', '2026').map(Number))
      for (const set of list('DATA', 'full,sparse,stress')) jobs.push([size, locale, year, set]);
  }
// JOBS walks that many pages at once.
let next = 0;
await Promise.all(
  Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => {
    while (next < jobs.length) {
      await walk(...jobs[next++]!);
      console.log(`${next}/${jobs.length} walks: ${seen} screens, ${problems.length} problems`);
    }
  }),
);
await browser.close();
console.log(problems.join('\n') || 'no problems');
process.exit(problems.length ? 1 : 0);
