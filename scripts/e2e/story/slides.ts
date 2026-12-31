/** Every screen of the story, one by one. */
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { only } from './config.ts';
import type { geometryChecks } from './geometry.ts';
import type { legibilityChecks } from './legibility.ts';
import { fail, note } from './report.ts';
import type { View } from './view.types.ts';

export async function walkScreens(
  view: View,
  idxs: number[],
  { info, edgesCovered }: ReturnType<typeof geometryChecks>,
  { capContrast }: ReturnType<typeof legibilityChecks>,
): Promise<void> {
  const { page, cfg, dir, mobile, wide, count, flush, current, goto } = view;
      for (const i of idxs) {
        await goto(i);
        let r = await info(i);
        if (r.bad.length) {
          await sleep(2500);
          r = await info(i);
        } /* on a loaded machine an animation may take longer: measured again */
        const name = await page.evaluate(
          (i) => document.querySelectorAll<HTMLElement>('.stage .slide')[i].className.match(/sl-(\w+)/)![1]!,
          i,
        );
        await page.screenshot({ path: join(dir, `s${String(i).padStart(2, '0')}-${name}.png`) });
        if (r.scrollX > 0) fail(cfg, `${name}: sideways scroll of ${r.scrollX}px`);
        if (wide && r.scrollY > 4) note(cfg, `${name}: the page overflows ${r.scrollY}px vertically`);
        for (const b of r.bad) fail(cfg, `${name}: ${b}`);
        if (r.fill !== null && r.fill < 40) note(cfg, `${name}: the visual takes only ${r.fill} % of its part`);
        await edgesCovered(name);
        if (mobile) await capContrast(name);
        flush(`screen ${name}`);
      }

  if (!only) {
      if (wide) {
        const small = await page.evaluate(
          () =>
            [...document.querySelectorAll<HTMLElement>('.rail .rl,.rail .tt')].filter(
              (e) => parseFloat(getComputedStyle(e).fontSize) < 12,
            ).length,
        );
        if (small) fail(cfg, `the index has ${small} texts under 12px`);
      }
      // the last screen stays: the story does not start over by itself
      await goto(count - 1);
      await page.mouse.move(0, 0);
      await sleep(9500);
      if ((await current()) !== count - 1) fail(cfg, 'the story started over by itself at the end');
  }
}
