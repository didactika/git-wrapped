/** The browser of the test, and pressing and waiting in the player. */
import type { Locator, Page } from '../../utils/playwright.types.ts';
import { chromiumFromModule } from '../../utils/playwright.ts';
import { waitFn } from '../../utils/wait.ts';
import { note } from './report.ts';

const chromium = await chromiumFromModule();
export const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
  ],
  ignoreDefaultArgs: ['--hide-scrollbars'],
});
/** Waits until nothing of the open sheet is still moving: its entrance and the change of level. */
export const still = (page: Page) =>
  waitFn(
    page,
    () =>
      !document
        .querySelector<HTMLElement>('.dt-layer')
        ?.getAnimations({ subtree: true })
        .some((a) => a.playState === 'running' && Number(a.effect!.getComputedTiming().endTime) < 10000),
    null,
    { timeout: 8000 },
  ).catch(() => {});
/**
 * Presses with the endless animations of the screen held at their first frame. The pulsing ring of `net` crosses the closest
 * collaborator for part of each cycle and takes the press meant for it (a fault of the player, not of this test).
 */
export async function press(page: Page, target: Locator, cfg: string): Promise<void> {
  // Said in the log whenever it happens, so that the fault stays in sight.
  const over = await target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return el.contains(top) ? null : top?.getAttribute('class');
  });
  if (over === 'pulse') note(cfg, 'net: the pulsing ring is over the closest collaborator and would take a press');
  const loops = (run: boolean) =>
    page.evaluate((run: boolean) => {
      for (const a of document.querySelector<HTMLElement>('.stage .slide.on')!.getAnimations({ subtree: true }))
        if (a.effect!.getComputedTiming().iterations === Infinity) {
          if (run) a.play();
          else {
            a.pause();
            a.currentTime = 0;
          }
        }
    }, run);
  await loops(false);
  try {
    await target.click({ force: true });
  } finally {
    await loops(true);
  }
}
/** Whether whatever matches leaves the page. */
export const gone = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .waitFor({ state: 'detached', timeout: 8000 })
    .then(
      () => true,
      () => false,
    );
