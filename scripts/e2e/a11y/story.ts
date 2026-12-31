/**
 * The story for who does not see it: every screen of the first design and one of each other one, gone through with the
 * keyboard alone. Each screen has a name, only the one shown is read, the change is announced and the sheets are dialogs.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { ROOT } from '../../utils/paths.ts';
import type { Browser, Page } from '../../utils/playwright.types.ts';
import { nameless } from '../admin/audit.ts';
import { axe, bad, DEMO } from './config.ts';
import { dialog } from './dialog.ts';

const DIR = join(ROOT, 'packages/web/src/story/designs');
const DESIGNS: string[] = readdirSync(DIR, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => JSON.parse(readFileSync(join(DIR, e.name, 'design.json'), 'utf8')).id)
  .sort();

/** The screen shown, its name and what the player announces. */
const shown = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll('.stage .slide')];
    const at = all.findIndex((s) => s.classList.contains('on'));
    return {
      at,
      count: all.length,
      name: all[at]!.getAttribute('aria-label') ?? '',
      unnamed: all.filter((s) => !s.getAttribute('aria-label')?.trim()).length,
      live: document.querySelector('[data-live]')!.textContent ?? '',
    };
  });

async function story(browser: Browser, scheme: string, width: number, height: number, design: string) {
  // Without motion nothing moves by itself and what is measured is the screen as it stays.
  const ctx = await browser.newContext({
    viewport: { width, height },
    colorScheme: scheme,
    reducedMotion: 'reduce',
    locale: 'en-US',
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => bad(design, `pageerror: ${e.message}`));
  await page.goto(`${DEMO}/?design=${design}#/demo/person/wrapped/2026`);
  await page.locator('.stage .slide.on').waitFor({ timeout: 20000 });
  await sleep(1200);
  return { ctx, page };
}

/** What is heard of the screen: its own name and no other screen's. */
async function read(page: Page, where: string): Promise<void> {
  const s = await shown(page);
  if (s.unnamed) bad(where, `${s.unnamed} screens have no name`);
  const tree = await page.locator('.stage').ariaSnapshot();
  const articles = [...tree.matchAll(/- article "((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
  if (articles.length !== 1 || articles[0] !== s.name)
    bad(where, `the screens read are ${JSON.stringify(articles)}, the one shown is “${s.name}”`);
}

/** Presses Tab from the player until the focus is on something that matches. */
async function tabTo(page: Page, selector: string): Promise<boolean> {
  await page.locator('.player').focus();
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate((s) => !!document.activeElement?.matches(s), selector)) return true;
  }
  return false;
}

/** The whole story with the keyboard alone, every screen measured and every sheet opened. */
async function walk(browser: Browser, scheme: string, width: number, height: number, measure: boolean) {
  const { ctx, page } = await story(browser, scheme, width, height, 'classic');
  await page.locator('.player').focus();
  const { count } = await shown(page);
  for (let i = 0; i < count; i++) {
    const where = `${width} ${scheme} screen ${i}`;
    if (i) {
      await page.locator('.player').focus();
      await page.keyboard.press('ArrowRight');
      // The screen left behind stays for the time of the change.
      await sleep(1300);
    }
    const s = await shown(page);
    if (s.at !== i) {
      bad(where, `the right arrow key does not reach it (at ${s.at})`);
      break;
    }
    if (!s.live.startsWith(s.name)) bad(where, `the change is not announced: “${s.live}” for “${s.name}”`);
    await read(page, where);
    if (measure) await axe(page, where);
    for (const m of await nameless(page)) bad(where, m);
    // The first thing of the screen that opens a detail, reached with Tab.
    const pressable = await page.locator('.stage .slide.on [data-d]:visible').count();
    if (pressable) {
      if (!(await tabTo(page, '.stage .slide.on [data-d]'))) bad(where, 'Tab does not reach what opens a detail');
      else await dialog(page, `${where} detail`, page.locator(':focus'), page.locator(':focus'));
    }
  }
  if (!(await tabTo(page, '.shr-btn[data-a="share"]')))
    bad(`${width} ${scheme}`, 'Tab does not reach the share button');
  else await dialog(page, `${width} ${scheme} share`, page.locator('.stage .shr-btn[data-a="share"]'));
  console.log(`  classic ${width} ${scheme}: ${count} screens by keyboard`);
  await ctx.close();
}

export async function stories(browser: Browser, scheme: string): Promise<void> {
  // A phone, with sheets from the foot, and a computer, with a panel beside the screen.
  await walk(browser, scheme, 390, 844, true);
  if (scheme === 'light') await walk(browser, scheme, 1440, 900, false);
  // One screen of each other design: a different one for each, so that together they cover more of them.
  for (const [n, design] of DESIGNS.filter((d) => d !== 'classic').entries()) {
    const { ctx, page } = await story(browser, scheme, 390, 844, design);
    await page.locator('.player').focus();
    for (let i = 0; i <= n; i++) {
      await page.keyboard.press('ArrowRight');
      await sleep(350);
    }
    await sleep(900);
    await read(page, `${design} ${scheme}`);
    await axe(page, `${design} ${scheme}`);
    await ctx.close();
  }
}
