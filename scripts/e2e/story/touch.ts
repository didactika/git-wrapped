/**
 * Touch screens: no arrows on the screen, and a tap on an edge or a swipe moves through every screen. A phone on its side
 * gives the whole screen to the stage, with its buttons beside it.
 */
import { join } from 'node:path';
import { sleep } from '../../utils/wait.ts';
import { base, env, hash, out } from './config.ts';
import { gestures } from './gestures.ts';
import { browser } from './page.ts';
import { fail } from './report.ts';
import { walkByTouch } from './touch-walk.ts';

export async function touchScreens(): Promise<void> {
  console.log('\n== touch');
  for (const [width, height] of env('TOUCH', '360x640,390x844,420x880,800x360,667x375,1024x768').map((v) =>
    v.split('x').map(Number),
  )) {
    const cfg = `touch-${width}x${height}`;
    const ctx = await browser.newContext({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
    });
    // The last things the page heard from the fingers, to be said when a gesture does not do what it should.
    await ctx.addInitScript(() => {
      window.__heard = [];
      for (const type of [
        'pointerdown',
        'pointercancel',
        'pointerup',
        'touchcancel',
        'contextmenu',
        'click',
        'scroll',
        'hashchange',
      ])
        addEventListener(
          type,
          (e) => {
            window.__heard.push(
              `${type} ${(e as MouseEvent).clientX === undefined ? '' : `${Math.round((e as MouseEvent).clientX)},${Math.round((e as MouseEvent).clientY)} `}${(e.target as Element | null)?.getAttribute?.('class') ?? ''} at ${Math.round(e.timeStamp)}`,
            );
            window.__heard.splice(0, window.__heard.length - 16);
          },
          true,
        );
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    const heard = () => page.evaluate(() => window.__heard.join('; ') || 'nothing');
    await page.goto(`${base.replace(/\/$/, '')}/${hash}`, { waitUntil: 'load' });
    await page.waitForSelector('.stage .slide', { timeout: 20000 });
    await sleep(1500);
    await page.locator('.stage').scrollIntoViewIfNeeded();
    const current = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.stage .slide')].findIndex((x) => x.classList.contains('on')),
      );
    const count = await page.locator('.stage .slide').count();
    const shown = await page.evaluate(
      () =>
        [...document.querySelectorAll<HTMLElement>('.nv,.ctrl [data-a="prev"],.ctrl [data-a="next"]')].filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width > 1 && r.height > 1;
        }).length,
    );
    if (shown) fail(cfg, `${shown} arrows are on the screen`);
    // The keyboard still reaches them, and sees where it is.
    const seen = await page.evaluate(() => {
      const b = [...document.querySelectorAll<HTMLElement>('.nv-next,.ctrl [data-a="next"]')].find(
        (x) => getComputedStyle(x).display !== 'none',
      );
      (b as HTMLElement | undefined)?.focus({ focusVisible: true } as FocusOptions);
      const r = b?.getBoundingClientRect();
      (b as HTMLElement | undefined)?.blur();
      return r?.width ?? 0;
    });
    if (seen < 40) fail(cfg, `the focused arrow is ${seen}px wide`);
    const over = await page.evaluate(() => {
      const box = [...document.querySelectorAll<HTMLElement>('.shr-btn,.stage-back-float,.ctrl button,.cap,.rail')]
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.width > 1 && r.height > 1);
      return box.filter((a, i) =>
        box.some(
          (b, j) =>
            j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1,
        ),
      ).length;
    });
    if (over) fail(cfg, 'controls overlap');
    // Leaving on a phone: a cross at the top right of the stage, beside the share button and like it, with a finger's worth of target each.
    const land = width > height && height <= 500;
    const phone = width <= 640 || land;
    if (land) {
      const g = await page.evaluate(() => {
        const st = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
        const controls = [...document.querySelectorAll<HTMLElement>('.shr-btn,.ctrl button[data-a="pp"]')].map((e) =>
          e.getBoundingClientRect(),
        );
        return {
          stage: st.left >= -0.5 && st.top >= -0.5 && st.right <= innerWidth + 0.5 && st.bottom <= innerHeight + 0.5,
          height: st.height / innerHeight,
          ratio: st.width / st.height,
          scroll: Math.max(
            document.documentElement.scrollWidth - innerWidth,
            document.documentElement.scrollHeight - innerHeight,
          ),
          controls: controls.length,
          bad: controls.filter(
            (r) =>
              r.width < 44 ||
              r.height < 44 ||
              r.left < 0 ||
              r.right > innerWidth ||
              r.bottom > innerHeight ||
              (r.right > st.left + 0.5 && r.left < st.right - 0.5),
          ).length,
          chrome: [...document.querySelectorAll<HTMLElement>('.topbar,.banner,.stage-bar,.rail,.cap')].filter(
            (e) => e.getClientRects().length,
          ).length,
          clock: document.querySelector<HTMLElement>('.stage .prog .seg.active i')?.getAnimations().length ?? 0,
        };
      });
      if (!g.stage || g.height < 0.95 || g.ratio < 1.3 || g.ratio > 1.8)
        fail(cfg, `the stage does not take the screen: ${JSON.stringify(g)}`);
      if (g.scroll > 0) fail(cfg, `the page scrolls ${g.scroll}px`);
      if (g.controls !== 3 || g.bad)
        fail(cfg, `${g.bad} of ${g.controls} controls are small, off the screen or over the stage`);
      if (g.chrome) fail(cfg, 'the bars of the page are still shown');
      if (!g.clock) fail(cfg, 'the clock of the screen does not run');
    }
    const exit = await page.evaluate(() => {
      const x = document.querySelector<HTMLElement>('.player .xit-btn')!;
      const share = document.querySelector<HTMLElement>('.player .shr-btn[data-a="share"]')!;
      if (!x || getComputedStyle(x).display === 'none') return null;
      const a = x.getBoundingClientRect();
      const b = share.getBoundingClientRect();
      const st = document.querySelector<HTMLElement>('.stage')!.getBoundingClientRect();
      const line = Math.max(
        ...[...document.querySelectorAll<HTMLElement>('.stage .prog .seg')].map(
          (e) => e.getBoundingClientRect().bottom,
        ),
      );
      const range = document.createRange();
      range.selectNodeContents(document.querySelector<HTMLElement>('.stage .actl')!);
      const act = range.getBoundingClientRect();
      const hit = (el: Element, r: DOMRect) =>
        [
          [-21, 0],
          [21, 0],
          [0, -21],
          [0, 21],
        ].every(([dx, dy]) =>
          el.contains(document.elementFromPoint(r.left + r.width / 2 + dx, r.top + r.height / 2 + dy)),
        );
      return {
        name: x.getAttribute('aria-label'),
        same: Math.abs(a.width - b.width) < 0.5 && Math.abs(a.top - b.top) < 0.5,
        gap: a.left - b.right,
        right: st.right - a.right,
        below: a.top - line,
        act: b.left - act.right,
        hit: hit(x, a) && hit(share, b),
        inView: a.right <= innerWidth && a.bottom <= innerHeight,
      };
    });
    if (phone) {
      if (!exit) fail(cfg, 'there is no cross to leave with');
      // beside the stage the two buttons stand one under the other; on it, side by side under the bar of screens
      else if (
        !exit.name ||
        !exit.hit ||
        !exit.inView ||
        (!land && (!exit.same || exit.gap < 8 || exit.right > 32 || exit.below < 0 || exit.act < 0))
      )
        fail(cfg, `the cross: ${JSON.stringify(exit)}`);
    } else if (exit) fail(cfg, 'a cross outside the phone layout');
    await page.screenshot({ path: join(out, `${cfg}.png`) });
    const fingers = gestures(page, cdp, phone);
    // A finger does not stop the clock of the story, and on a busy machine a slow gesture outlasts a screen: it is paused, as a
    // person would, so that only the gestures move it.
    await page.locator('.player [data-a="pp"]').first().dispatchEvent('click');
    if (!(await page.locator('.player.paused').count())) fail(cfg, 'the story does not pause');
    await walkByTouch({ page, cfg, count, phone, exit, current, heard }, fingers);
    console.log(`  ${cfg}: ${count} screens`);
    await ctx.close();
  }
}
