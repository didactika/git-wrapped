/** A page of the story that is resized, what it looks like, and how that compares with one opened at the size. */
import { sleep } from '../../utils/wait.ts';
import type { BrowserContext, Page } from '../../utils/playwright.types.ts';
import { base, hash } from './config.ts';
import { browser } from './page.ts';
import { fail } from './report.ts';

export interface Size {
  width: number;
  height: number;
  scale: number;
}
export const size = (width: number, height: number, scale = 1): Size => ({ width, height, scale });
export const DOWN = [1440, 1100, 900, 700, 641, 640, 500, 390].map((w) => size(w, 900));
export const WALK = [
    ...DOWN,
    ...DOWN.slice(0, -1).reverse(),
    size(1440, 500),
    size(1440, 900),
    size(700, 500),
    size(700, 900),
    size(500, 500),
    size(1440, 900),
    /* browser zoom: fewer CSS px, each one drawn larger */ size(960, 600, 1.5),
    size(720, 450, 2),
    size(576, 360, 2.5),
    size(1440, 900),
  ];
export const url = (design: string) => `${base.replace(/\/$/, '')}/?design=${design}${hash}`;
export const open = async (design: string, at: Size) => {
    /* with reduced motion the story does not advance by itself: every page stands on the same screen */
    const ctx = await browser.newContext({
      viewport: { width: at.width, height: at.height },
      deviceScaleFactor: at.scale,
      reducedMotion: 'reduce',
      ...(process.env.LOCALE ? { locale: process.env.LOCALE } : {}),
    });
    const page = await ctx.newPage();
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errs.push(m.text());
    });
    await page.goto(url(design), { waitUntil: 'load' });
    await page.waitForSelector('.stage .slide', { timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    await sleep(900);
    return { ctx, page, errs };
  };
export type State = Awaited<ReturnType<typeof state>>;
export const state = (page: Page) =>
    page.evaluate(() => {
      const stage = document.querySelector<HTMLElement>('.stage')!;
      const r = stage.getBoundingClientRect();
      const on = stage.querySelector<HTMLElement>('.slide.on')!;
      const shown = (e: Element) => {
        const q = e.getBoundingClientRect();
        return q.width > 1 && q.height > 1 && getComputedStyle(e).visibility !== 'hidden';
      };
      const controls = [...document.querySelectorAll<HTMLElement>('.nv,.ctrl button,.shr-btn,.cap,.rail')].filter(shown);
      const boxes = controls.map((e) => e.getBoundingClientRect());
      const sheet = document.querySelector<HTMLElement>('.dt-sheet')?.getBoundingClientRect();
      return {
        sx: document.documentElement.scrollWidth - innerWidth,
        x: r.left,
        y: r.top,
        right: r.right - innerWidth,
        bottom: r.bottom - innerHeight,
        w: r.width,
        h: r.height,
        mode: `${stage.dataset.mode} ${stage.dataset.size}`,
        text: [...on.querySelectorAll<HTMLElement>('.say,.mega,.h2,.arch,.huge,.k,.foot')].map((e) =>
          parseFloat(getComputedStyle(e).fontSize),
        ),
        canvases: [...stage.querySelectorAll<HTMLCanvasElement>('canvas')].filter(shown).map((c) => [c.width, c.height]),
        arrows: ['prev', 'next'].filter((a) => ![...document.querySelectorAll<HTMLElement>(`[data-a="${a}"]`)].some(shown)),
        over: boxes
          .flatMap((a, i) =>
            boxes.map((b, j) =>
              j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
                ? `${controls[i].className} / ${controls[j].className}`
                : '',
            ),
          )
          .filter(Boolean),
        sheet: sheet ? Math.max(-sheet.left, sheet.right - innerWidth, -sheet.top, sheet.bottom - innerHeight) : 0,
      };
    });
export const label = (at: Size) => `${at.width}x${at.height}${at.scale > 1 ? `@${at.scale}` : ''}`;
export const compare = (cfg: string, got: State, want: State, panel?: boolean) => {
    if (got.sx > 0) fail(cfg, `sideways scroll of ${got.sx}px`);
    if (got.x < -1 || got.right > 1 || (want.bottom <= 1 && got.bottom > 1))
      fail(cfg, `the stage leaves the window: left ${got.x}, right +${got.right}, bottom +${got.bottom}`);
    if (Math.abs(got.w - want.w) > 2 || Math.abs(got.h - want.h) > 2)
      fail(
        cfg,
        `stage ${Math.round(got.w)}x${Math.round(got.h)}, opened at this size ${Math.round(want.w)}x${Math.round(want.h)}`,
      );
    if (got.mode !== want.mode) fail(cfg, `mode ${got.mode}, opened at this size ${want.mode}`);
    if (got.sheet > 1) fail(cfg, `the panel leaves the window by ${Math.round(got.sheet)}px`);
    if (panel) return; /* the panel narrows the screen and covers the controls */
    if (got.text.length !== want.text.length || got.text.some((v, i) => Math.abs(v - want.text[i]!) > 1))
      fail(cfg, `lettering ${got.text.map(Math.round)}, opened at this size ${want.text.map(Math.round)}`);
    if (
      got.canvases.length !== want.canvases.length ||
      got.canvases.some((c, i) => Math.abs(c[0]! - want.canvases[i]![0]!) > 4 || Math.abs(c[1]! - want.canvases[i]![1]!) > 4)
    )
      fail(cfg, `canvases ${JSON.stringify(got.canvases)}, opened at this size ${JSON.stringify(want.canvases)}`);
    if (got.arrows.length) fail(cfg, `with a mouse there is no ${got.arrows.join(' nor ')} control`);
    if (got.over.length) fail(cfg, `controls overlap: ${got.over.join(', ')}`);
  };
  /** Resizes the open page; a zoomed one is a smaller window with more device pixels per px. */
export const resizer = async (ctx: BrowserContext, page: Page) => {
    const cdp = await ctx.newCDPSession(page);
    return async (at: Size) => {
      await page.setViewportSize({
        width: at.width,
        height: at.height,
      }); /* Playwright's own, so that screenshots follow */
      if (at.scale > 1)
        await cdp.send('Emulation.setDeviceMetricsOverride', {
          width: at.width,
          height: at.height,
          deviceScaleFactor: at.scale,
          mobile: false,
        });
      await sleep(900);
    };
  };
