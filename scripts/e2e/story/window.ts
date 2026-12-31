/** One window: a width and a colour scheme, walked with the steps asked for. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { sleep, waitFn } from '../../utils/wait.ts';
import { base, hash, only, out, steps, VIEWPORTS } from './config.ts';
import { walkDetails } from './detail.ts';
import { geometryChecks } from './geometry.ts';
import { legibilityChecks } from './legibility.ts';
import { browser } from './page.ts';
import { fail } from './report.ts';
import { walkShares } from './share.ts';
import { walkScreens } from './slides.ts';
import type { View } from './view.types.ts';

export async function walkWindow(vp: string, scheme: string): Promise<void> {
    const [width, height] = VIEWPORTS[vp] ?? [Number(vp), 800];
    const cfg = `${vp}-${scheme}`;
    const dir = join(out, cfg);
    mkdirSync(dir, { recursive: true });
    console.log(`\n== ${cfg} (${width}x${height})`);
    const mobile = width < 600;
    const ctx = await browser.newContext({
      viewport: { width, height },
      colorScheme: scheme,
      deviceScaleFactor: 1,
      isMobile: mobile,
      hasTouch: mobile,
      acceptDownloads: true,
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await ctx.newPage();
    {
      const orig = page.screenshot.bind(page);
      page.screenshot = (o) => orig({ caret: 'initial', ...o });
    }
    await page.addInitScript(() => {
      window.__csp = [];
      addEventListener('securitypolicyviolation', (e) =>
        window.__csp.push(
          `${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}:${e.columnNumber} ${String(e.sample).slice(0, 80)}`,
        ),
      );
    });
    const errs: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' || (m.type() === 'warning' && /Refused|CSP|Content Security/i.test(m.text())))
        errs.push(`${m.type()}: ${m.text()}`);
    });
    page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => errs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => {
      if (r.status() >= 400) errs.push(`http ${r.status()}: ${r.url()}`);
    });
    const flush = (where: string) => {
      for (const e of errs.splice(0)) fail(cfg, `${where}: ${e}`);
    };

    await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
    // A story that never comes says what the page was doing, not only that the wait ran out.
    await page.waitForSelector('.stage .slide', { timeout: 20000 }).catch(async (e) => {
      flush('load');
      console.log(
        `  the page at ${page.url()}: ${await page.evaluate(() => document.querySelector<HTMLElement>('#app')?.innerText.slice(0, 300))}`,
      );
      await page.screenshot({ path: join(dir, 'no-story.png') });
      throw e;
    });
    await sleep(1200);
    // landscape composition (tablet and desktop) and panels on one side (desktop only)
    const wide = await page.evaluate(() => document.querySelector<HTMLElement>('.stage')?.dataset.mode === 'wide');
    const desk = await page.evaluate(() => document.querySelector<HTMLElement>('.stage')?.dataset.size === 'desk');
    const count = await page.evaluate(() => document.querySelectorAll<HTMLElement>('.stage .slide').length);
    console.log(`  mode ${desk ? 'desktop' : wide ? 'tablet' : 'phone'}, ${count} screens`);

    // The story advances by itself: where it is gets checked after each step and at the end, without assuming how many remain.
    const current = () =>
      page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.stage .slide')].findIndex((s) => s.classList.contains('on')));
    const goto = async (i: number) => {
      // If already on it, its clock may be about to expire: leave and come back.
      if ((await current()) === i) {
        if (wide) await page.click(`.th[data-go="${i ? 0 : 1}"]`);
        else await page.locator(`.ctrl [data-a="${i ? 'prev' : 'next'}"]`).dispatchEvent('click');
        await sleep(200);
      }
      for (let attempt = 0; attempt < 4; attempt++) {
        if (wide) await page.click(`.th[data-go="${i}"]`);
        else
          for (let n = 0, cur = await current(); cur !== i && n < 60; n++, cur = await current()) {
            await page.locator(`.ctrl [data-a="${cur < i ? 'next' : 'prev'}"]`).dispatchEvent('click');
            await sleep(200);
          }
        await sleep(2500);
        if ((await current()) === i) break;
      }
      if ((await current()) !== i) fail(cfg, `could not reach screen ${i}`);
      // with the pointer on it the story waits: it does not advance in the middle of a screenshot or a touch
      const box = await page.locator('.stage').boundingBox();
      if (box) await page.mouse.move(box.x + 4, box.y + box.height / 2);
      // the transition between screens has finished
      await waitFn(
        page,
        () =>
          !document.querySelector<HTMLElement>('.stage .slide.prev') &&
          !document
            .querySelector<HTMLElement>('.stage .slide.on')
            ?.getAnimations()
            .some((a) => /^(wipe|tr-)/.test((a as CSSAnimation).animationName ?? '') && a.playState === 'running'),
        null,
        { timeout: 8000 },
      ).catch(() => {});
    };
    const view: View = { page, cfg, dir, vp, mobile, wide, desk, count, flush, current, goto };
    const geometry = geometryChecks(view);
    const legibility = legibilityChecks(view);
    if (wide) await geometry.strip();

    const idxs = [...Array(count).keys()].filter((i) => !only || only.includes(i));
    if (steps.includes('slides')) await walkScreens(view, idxs, geometry, legibility);
    if (steps.includes('detail')) await walkDetails(view, idxs, geometry, legibility);
    if (steps.includes('share')) await walkShares(view, geometry, legibility);
    await ctx.close();
}
