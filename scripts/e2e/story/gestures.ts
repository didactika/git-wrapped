/** The fingers: where they may tap, how they swipe and drag, and waiting for the screen to arrive. */
import { sleep, waitFn } from '../../utils/wait.ts';
import type { CdpSession, Page } from '../../utils/playwright.types.ts';

export function gestures(page: Page, cdp: CdpSession, phone: boolean) {
    /** A point near that edge where nothing pressable is. */
    const edge = (fx: number) =>
      page.evaluate((fx) => {
        const r = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
        for (let fy = 0.2; fy < 0.9; fy += 0.02) {
          const x = r.left + r.width * fx;
          const y = r.top + r.height * fy;
          const el = document.elementFromPoint(x, y);
          const byButton = [...document.querySelectorAll<HTMLElement>('.stage .shr-btn')].some((b) => {
            const q = b.getBoundingClientRect();
            return q.width && x > q.left - 24 && x < q.right + 24 && y > q.top - 24 && y < q.bottom + 24;
          });
          /* a touch that close to a button is taken as a touch on it */ const pressable =
            'button,a,input,[data-d],[role="button"],[data-drag],[data-replay]';
          const near = [-24, -12, 0, 12, 24];
          const byControl = near.some((dx) =>
            near.some((dy) => document.elementFromPoint(x + dx, y + dy)?.closest(pressable)),
          );
          if (!byButton && !byControl && el?.closest('.stage') && !el.closest(pressable)) return [x, y];
        }
        return null;
      }, fx);
    // On a phone a thumb swipes in an arc: it starts upwards and then goes across. Nothing may take that gesture away.
    const finger = async (x: number, y: number, dir: number, { arc = phone, ms = 0, every = 0 } = {}) => {
      // `every` stamps the touches that many milliseconds apart: the speed of a real finger, however busy the machine is
      const from = Date.now() / 1000 - (every * 7) / 1000;
      let n = 0;
      const touch = (type: string, px?: number, py?: number) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: px === undefined ? [] : [{ x: px, y: py }],
          ...(every ? { timestamp: from + (n++ * every) / 1000 } : {}),
        });
      const steps: [string, number?, number?][] = [
        ['touchStart', x + dir * 60, y],
        ...([
          [0.02, 9],
          [0.07, 20],
          [0.25, 24],
          [0.5, 26],
          [0.75, 28],
          [1, 30],
        ] as [number, number][]).map(([f, up]): [string, number, number] => ['touchMove', x + dir * 60 - dir * 140 * f, arc ? y - up : y]),
        ['touchEnd'],
      ];
      // a flick is sent in one go, so that a busy machine does not turn it into a drag; a drag takes its time
      if (!ms) await Promise.all(steps.map((step) => touch(...step)));
      else
        for (const step of steps) {
          await sleep(ms / (steps.length - 1));
          await touch(...step);
        }
    };
    const swipe = async (dir: number, every = 0) => {
      const at = await page.evaluate(() => {
        const r = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
        for (const fy of [0.5, 0.3, 0.7, 0.18, 0.85]) {
          const x = r.left + r.width / 2;
          const y = r.top + r.height * fy;
          const free = [-60, 0, 60].every((dx) => {
            const el = document.elementFromPoint(x + dx, y);
            return el?.closest('.stage') && !el.closest('[data-drag]');
          });
          if (free) return [x, y];
        }
        return null;
      });
      if (at) await finger(at[0], at[1], dir, { every });
      else {
        const held = await draggable();
        if (!held) return false;
        await finger(held[0], held[1], dir, { arc: false });
      } // all of it can be dragged: a flick still moves
      return true;
    };
    /**
     * Where to aim at what can be dragged on the screen being shown (the needle, the print), if anything can. The finger lands
     * 60 px to the right of the aim: the aim is chosen so that this point is really on the control, which on a small screen
     * is narrower than 120 px or partly under something else.
     */
    const draggable = () =>
      page.evaluate(() => {
        const el = document.querySelector<HTMLElement>('.stage .slide.on [data-drag]')!;
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        for (let dx = 60; dx >= -60; dx -= 6)
          if (el.contains(document.elementFromPoint(x + dx, y))) return [x + dx - 60, y];
        return [x, y];
      });
    /** Waits until the screen has finished arriving: what is still moving could end up under, or out from under, the finger. */
    const arrived = () =>
      waitFn(
        page,
        () =>
          !document
            .querySelector<HTMLElement>('.stage .slide.on')!
            .getAnimations({ subtree: true })
            .some((a) => a.playState === 'running' && a.effect!.getComputedTiming().endTime !== Infinity),
        null,
        { timeout: 8000 },
      ).catch(() => {});
  return { edge, finger, swipe, draggable, arrived };
}
