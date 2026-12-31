/** The stage uses the window at every computer size, and the page does not have to scroll. */
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { base, hash, out, PC, STAGE_SHARE, VIEWPORTS } from './config.ts';
import { browser } from './page.ts';
import { fail } from './report.ts';

export async function stageSizes(): Promise<void> {
  console.log('\n== stage size');
  for (const vp of PC) {
    const [width, height] = VIEWPORTS[vp];
    const cfg = `${width}x${height}`;
    const ctx = await browser.newContext({
      viewport: { width, height },
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
    });
    const page = await ctx.newPage();
    await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
    await page.waitForSelector('.stage .slide', { timeout: 20000 });
    await sleep(2500);
    const g = await page.evaluate(() => {
      const st = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
      return {
        w: Math.round(st.width),
        h: Math.round(st.height),
        share: st.height / innerHeight,
        sx: document.documentElement.scrollWidth - innerWidth,
        sy: document.documentElement.scrollHeight - innerHeight,
        over:
          document.querySelector<HTMLElement>('.rail-in')!.scrollWidth -
          document.querySelector<HTMLElement>('.rail-in')!.clientWidth,
      };
    });
    console.log(`  ${cfg}: stage ${g.w}x${g.h}, ${(g.share * 100).toFixed(1)} % of the height`);
    if (g.share < STAGE_SHARE)
      fail(cfg, `the stage takes ${(g.share * 100).toFixed(1)} % of the height (at least ${STAGE_SHARE * 100} %)`);
    if (g.sx > 0 || g.sy > 0 || g.over > 0)
      fail(cfg, `overflow: horizontal ${g.sx}px, vertical ${g.sy}px, strip ${g.over}px`);
    await page.screenshot({ path: join(out, `size-${cfg}.png`) });
    await ctx.close();
  }
}
