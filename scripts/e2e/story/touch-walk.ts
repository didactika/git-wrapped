/** A tap on an edge or a swipe moves through every screen; on a phone, the cross leaves. */
import { join } from 'node:path';
import { sleep, waitFn } from '../../utils/wait.ts';
import type { Page } from '../../utils/playwright.types.ts';
import { out } from './config.ts';
import type { gestures } from './gestures.ts';
import { fail, note } from './report.ts';

export interface TouchScreen {
  page: Page;
  cfg: string;
  count: number;
  phone: boolean;
  /** Whether there is a cross to leave with. */
  exit: unknown;
  current: () => Promise<number>;
  /** The last things the page heard from the fingers. */
  heard: () => Promise<string>;
}

export async function walkByTouch(
  { page, cfg, count, phone, exit, current, heard }: TouchScreen,
  { edge, finger, swipe, draggable, arrived }: ReturnType<typeof gestures>,
): Promise<void> {
  /** Whether that screen is the one shown, now or within a few seconds: a loaded machine takes longer to get there. */
  const reaches = async (screen: number): Promise<boolean> => {
    for (const end = Date.now() + 5000; (await current()) !== screen; await sleep(100)) {
      if (Date.now() > end) return false;
    }
    return true;
  };
    for (let i = 0; i < count - 1; i++) {
      await sleep(500);
      if ((await current()) !== i) {
        fail(cfg, `screen ${i}: the walk is at ${await current()}`);
        break;
      }
      await arrived();
      const right = (await edge(0.95)) ?? (await edge(0.98)) ?? (await edge(0.9));
      if (!right)
        note(cfg, `screen ${i}: nowhere on the right edge to tap`); // all of it can be pressed: the swipe below moves on
      else {
        await page.touchscreen.tap(right[0]!, right[1]!);
        await sleep(600);
        if (!(await reaches(i + 1))) fail(cfg, `screen ${i}: a tap on the right edge did not move on`);
      }
      const left = (await edge(0.05)) ?? (await edge(0.02)) ?? (await edge(0.1));
      if ((await current()) === i + 1) {
        if (!(await swipe(-1))) fail(cfg, `screen ${i + 1}: nowhere to swipe from`);
        else {
          await sleep(600);
          if (!(await reaches(i))) fail(cfg, `screen ${i + 1}: a swipe to the right did not go back`);
        }
      }
      if (!left && i > 0) note(cfg, `screen ${i}: nowhere on the left edge to tap`);
      await arrived(); // again: going back plays the entrance once more
      const held = (await current()) === i ? await draggable() : null;
      if (held) {
        // over what can be dragged a slow finger drags, and a flick moves on
        await finger(held[0], held[1], 1, { arc: false, ms: 700 });
        await sleep(600);
        if ((await current()) !== i) fail(cfg, `screen ${i}: a slow drag moved the story`);
        else {
          await finger(held[0], held[1], 1, { arc: false });
          await sleep(600);
          if (!(await reaches(i + 1))) fail(cfg, `screen ${i}: a flick over what is dragged did not move on`);
        }
      }
      if ((await current()) === i) {
        await swipe(1);
        await sleep(600);
      }
      if (!(await reaches(i + 1))) {
        fail(cfg, `screen ${i}: a swipe to the left did not move on; heard: ${await heard()}`);
        await page.locator('.nv-next,.ctrl [data-a="next"]').first().dispatchEvent('click');
      }
    }
    if (phone && exit) {
      // Right after a flick at the speed of a finger, which leaves an inertia in the browser: the tap is still a click.
      await arrived();
      await swipe(-1, 8);
      await sleep(100);
      await page.locator('.xit-btn').tap();
      await waitFn(page, () => !document.querySelector<HTMLElement>('.stage'), null, { timeout: 15000 }).catch(() => {});
      if (await page.locator('.stage').count()) {
        fail(cfg, `the cross did not leave the story; heard: ${await heard()}`);
        await page.screenshot({ path: join(out, `${cfg}-cross.png`) });
      }
    }
}
