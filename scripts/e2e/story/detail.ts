/** The detail of every screen: it opens, fits, gives one level more and closes. */
import { join } from 'node:path';
import { gone, press, still } from './page.ts';
import type { geometryChecks } from './geometry.ts';
import type { legibilityChecks } from './legibility.ts';
import { fail } from './report.ts';
import type { View } from './view.types.ts';

export async function walkDetails(
  view: View,
  idxs: number[],
  { covered, edgesCovered }: ReturnType<typeof geometryChecks>,
  { closeButton, wholeNumbers }: ReturnType<typeof legibilityChecks>,
): Promise<void> {
  const { page, cfg, dir, desk, flush, goto } = view;
      for (const i of idxs) {
        await goto(i);
        const name = await page.evaluate(
          (i) => document.querySelectorAll<HTMLElement>('.stage .slide')[i].className.match(/sl-(\w+)/)![1]!,
          i,
        );
        const keys = await page.evaluate(
          (i) => [
            ...new Set(
              [...document.querySelectorAll<HTMLElement>('.stage .slide')[i].querySelectorAll<HTMLElement>('[data-d]')].map((e) => e.dataset.d),
            ),
          ],
          i,
        );
        if (!keys.length) continue;
        // the "see more" button if there is one; otherwise, the first pressable element
        const pk = page.locator('.stage .slide.on [data-d].pk');
        const el = (await pk.count()) ? pk.first() : page.locator('.stage .slide.on [data-d]').first();
        const more = page.locator('.stage .slide.on .dtl[data-d]').first();
        const target = (await more.count()) ? more : el;
        await target.scrollIntoViewIfNeeded().catch(() => {});
        await press(page, target, cfg).catch((e) => fail(cfg, `${name}: could not press: ${e.message.split('\n')[0]}`));
        if (
          !(await page
            .locator('.dt-layer')
            .waitFor({ timeout: 15000 })
            .then(
              () => true,
              () => false,
            ))
        ) {
          fail(cfg, `${name}: the detail did not open`);
          continue;
        }
        await still(page);
        await page.screenshot({ path: join(dir, `d${String(i).padStart(2, '0')}-${name}.png`) });
        const geo = await page.evaluate(() => {
          const st = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
          const sh = document.querySelector<HTMLElement>('.dt-sheet')!.getBoundingClientRect();
          const side = !!document.querySelector<HTMLElement>('.dt-side')!;
          return {
            side,
            inside:
              sh.left >= st.left - 1 && sh.right <= st.right + 1 && sh.top >= st.top - 1 && sh.bottom <= st.bottom + 1,
            sx: document.documentElement.scrollWidth - innerWidth,
            stageW: Math.round(st.width),
          };
        });
        if (geo.side && !geo.inside) fail(cfg, `${name}: the detail sheet leaves the stage`);
        if (desk && !geo.side) fail(cfg, `${name}: on desktop the detail should be a side panel`);
        if (!desk && geo.side) fail(cfg, `${name}: on phone and tablet the detail should be a bottom sheet`);
        if (desk) {
          for (const c of await covered()) fail(cfg, `${name}: the panel covers ${c}`);
        }
        if (geo.sx > 0) fail(cfg, `${name}: sideways scroll with the detail open`);
        await closeButton(name);
        await wholeNumbers(name);
        if (desk) await edgesCovered(`${name} with panel`);
        // one level more: the first pressable row of the detail
        const to = page.locator('.dt-sheet [data-to]').first();
        if (await to.count()) {
          await to.scrollIntoViewIfNeeded().catch(() => {});
          await to.click({ force: true });
          await still(page);
          await closeButton(`${name} (2)`);
          await wholeNumbers(`${name} (2)`);
          await page.screenshot({ path: join(dir, `d${String(i).padStart(2, '0')}-${name}-2.png`) });
        }
        await page.keyboard.press('Escape');
        if (!(await gone(page, '.dt-layer'))) fail(cfg, `${name}: Escape did not close the detail`);
        if (!(await gone(page, '.stage.paneled')))
          fail(cfg, `${name}: the screen does not get its width back on closing`);
        flush(`detail ${name}`);
      }
}
