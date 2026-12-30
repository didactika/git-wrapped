#!/usr/bin/env node
// One image per design with every screen of the story at 1440 and 390 pixels, to look at it as a whole.
//
//   node scripts/serve.mjs dist-demo 8080 &
//   PW_MODULE=/path/to/node_modules/playwright node scripts/design-sheet.mjs http://localhost:8080 <design> [file.png]
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [base, design = 'classic', out = `design-${design}.png`] = process.argv.slice(2);
if (!base || !/^[a-z][a-z0-9-]*$/.test(design)) { console.error('Usage: node scripts/design-sheet.mjs <url> <design> [file.png]'); process.exit(2); }
const pw = await import(pathToFileURL(join(process.env.PW_MODULE ?? '/usr/local/lib/node_modules/playwright', 'index.mjs')).href);
const { chromium } = pw.default ?? pw;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const rows = [];
for (const [width, height, cell] of [[1440, 900, 420], [390, 844, 200]]) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${base}/?design=${design}#/demo/person/wrapped/2026`);
  await page.waitForSelector('.stage .slide', { timeout: 90000 }); await page.waitForTimeout(600);
  const count = await page.locator('.stage .slide').count();
  await page.locator('.player').focus();
  const shots = [];
  for (let i = 0; i < count; i++) {
    if (i) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(900);
    shots.push(await page.locator('.stage').screenshot());
  }
  rows.push(shots.map((b) => `<img src="data:image/png;base64,${b.toString('base64')}" width="${cell}">`).join(''));
  await context.close();
}
const sheet = await browser.newPage({ viewport: { width: 1780, height: 300 } });
await sheet.setContent(`<style>body{margin:0;padding:8px;background:#888}div{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px;align-items:flex-start}</style>${rows.map((r) => `<div>${r}</div>`).join('')}`);
await sheet.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(out);
