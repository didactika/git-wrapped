/**
 * One page, opened once and resized many times (narrower, wider, lower, zoomed, with a panel open, full screen), looks at every
 * size like a page opened there: no sideways scroll, the stage inside the window with the same size, mode, lettering and
 * canvases.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import type { Page } from '../../utils/playwright.types.ts';
import { env, out } from './config.ts';
import { press } from './page.ts';
import { compare, DOWN, label, open, resizer, size, state, WALK, type Size, type State } from './resize-page.ts';
import { fail, note } from './report.ts';

export async function resizeWalks(): Promise<void> {
  console.log('\n== resize');
  const dir = join(out, 'resize');
  mkdirSync(dir, { recursive: true });
  for (const design of env('DESIGNS', 'classic,magazine,terminal')) {
    const fresh = new Map<string, State>();
    for (const at of WALK) {
      if (fresh.has(label(at))) continue;
      const o = await open(design, at);
      fresh.set(label(at), await state(o.page));
      await o.ctx.close();
    }
    const walk = async (name: string, sizes: Size[], before?: (page: Page) => Promise<void>) => {
      const { ctx, page, errs } = await open(design, sizes[0]);
      const resize = await resizer(ctx, page);
      if (before) await before(page);
      let from = label(sizes[0]);
      for (const [i, at] of sizes.entries()) {
        if (i) await resize(at);
        const cfg = `resize ${design}${name} ${from} > ${label(at)}`;
        from = label(at);
        const got = await state(page);
        compare(cfg, got, fresh.get(label(at))!, !!before);
        if (!before && [1100, 700, 500].includes(at.width) && at.height === 900 && i < DOWN.length)
          await page.screenshot({ path: join(dir, `${design}-${at.width}.png`) });
        if (before && at.width === 1100)
          await page.screenshot({ path: join(dir, `${design}${name.replace(/ /g, '-')}-${at.width}.png`) });
      }
      for (const e of errs) fail(`resize ${design}${name}`, e);
      await ctx.close();
    };
    await walk('', WALK);
    if (design === 'classic') {
      const panel = [size(1440, 900), size(1100, 900), size(900, 900), size(700, 900), size(500, 900), size(1440, 900)];
      await walk(' with the share panel', panel, async (page: Page) => {
        await page.locator('.shr-btn[data-a="share"]').click();
        await page.waitForSelector('.dt-sheet');
        await sleep(900);
      });
      await walk(' with a detail', panel, async (page: Page) => {
        for (let i = 1; i < 20 && !(await page.locator('.stage .slide.on [data-d]').count()); i++) {
          await page.locator(`.th[data-go="${i}"]`).click();
          await sleep(600);
        }
        await press(page, page.locator('.stage .slide.on [data-d]').first(), 'resize');
        await page.waitForSelector('.dt-sheet');
        await sleep(900);
      });
      /* full screen in and out, then narrower */
      const { ctx, page } = await open(design, size(1440, 900));
      const resize = await resizer(ctx, page);
      await page.locator('.stage-bar button').last().click();
      await sleep(1200);
      if (!(await page.evaluate(() => !!document.fullscreenElement)))
        note('resize', 'the browser did not go full screen');
      else {
        const full = await state(page);
        if (full.sx > 0 || full.x < -1 || full.right > 1 || full.bottom > 1)
          fail(`resize ${design} full screen`, `the stage does not fit: ${JSON.stringify(full)}`);
        await page.evaluate(() => document.exitFullscreen());
        await sleep(1200);
        compare(`resize ${design} out of full screen`, await state(page), fresh.get('1440x900')!);
      }
      await resize(size(700, 900));
      compare(`resize ${design} after full screen > 700x900`, await state(page), fresh.get('700x900')!);
      await ctx.close();
    }
    console.log(`  ${design}: ${WALK.length} sizes`);
  }
}
