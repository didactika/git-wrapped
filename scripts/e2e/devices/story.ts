/**
 * The whole story of the demo in one design, moving as a person on that device would: by tapping an edge, by swiping, with the
 * buttons and the keys. A detail sheet is opened and closed, and a screen is shared until its image exists.
 */
import { sleep, waitFn } from '../../utils/wait.ts';
import type { Page } from '../../utils/playwright.types.ts';
import { bad, DEMO, note } from './config.ts';
import type { Win } from './window.ts';

const current = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('.stage .slide')].findIndex((s) => s.classList.contains('on')));

async function reaches(page: Page, screen: number): Promise<boolean> {
  for (const end = Date.now() + 5000; (await current(page)) !== screen; await sleep(80))
    if (Date.now() > end) return false;
  return true;
}

/** Waits until the screen has finished arriving: what still moves could be out of the screen only for a moment. */
const arrived = (page: Page) =>
  waitFn(
    page,
    () =>
      !document
        .querySelector('.stage .slide.on')!
        .getAnimations({ subtree: true })
        .some((a) => a.playState === 'running' && a.effect!.getComputedTiming().endTime !== Infinity),
    null,
    { timeout: 8000 },
  ).catch(() => {});

/** A point near the right edge of the stage where nothing pressable is: a finger there goes on. */
const rightEdge = (page: Page) =>
  page.evaluate(() => {
    const stage = document.querySelector('.stage')!.getBoundingClientRect();
    const pressable = 'button,a,input,[data-d],[role="button"],[data-drag],[data-replay]';
    const near = [-24, -12, 0, 12, 24];
    for (const fx of [0.95, 0.9, 0.98])
      for (let fy = 0.2; fy < 0.9; fy += 0.02) {
        const x = stage.left + stage.width * fx;
        const y = stage.top + stage.height * fy;
        const el = document.elementFromPoint(x, y);
        const byControl = near.some((dx) =>
          near.some((dy) => document.elementFromPoint(x + dx, y + dy)?.closest(pressable)),
        );
        if (el?.closest('.stage') && !byControl) return [x, y];
      }
    return null;
  });

/**
 * A finger going across the screen. Only Chromium can be driven by real touches: in the other engines the pointer events a
 * swipe produces are sent to what is under it, which tries what the player does with them, not what the browser does before.
 */
const swipe = (page: Page) =>
  page.evaluate(() => {
    const stage = document.querySelector('.stage')!.getBoundingClientRect();
    const x = stage.left + stage.width / 2 + 70;
    const heights = [0.5, 0.3, 0.7, 0.18, 0.85].map((fy) => stage.top + stage.height * fy);
    const on = (y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.stage *') ?? null;
    // Where all of the screen can be dragged, the stage itself hears it: a made-up pointer cannot be captured, so what is
    // dragged would throw. The touch test of Chromium does drag it, with real touches.
    const free = heights.find((h) => on(h) && !on(h)!.closest('[data-drag]'));
    const y = free ?? heights[0]!;
    const el = free === undefined ? document.querySelector('.stage')! : on(y)!;
    const send = (type: string, at: number) =>
      el.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: at, clientY: y }),
      );
    send('pointerdown', x);
    send('pointerup', x - 140);
    return true;
  });
/** The button of that name that is on the screen: the one beside the stage or the one under it. */
async function button(page: Page, action: string): Promise<boolean> {
  const all = page.locator(`.player :is(.nv,.ctrl button)[data-a="${action}"]`);
  for (let i = 0; i < (await all.count()); i++) {
    // On a phone the arrows are there only for the keyboard and the screen reader: a finger cannot press them.
    const box = await all.nth(i).boundingBox();
    if (box && box.width > 20 && (await all.nth(i).isVisible())) {
      await all.nth(i).click({ timeout: 5000 });
      return true;
    }
  }
  return false;
}

/** Goes to the next screen in the way that falls to this one. */
async function forward(win: Win, screen: number): Promise<string> {
  const { page, touch } = win;
  if (touch && screen % 3 === 0) {
    const at = await rightEdge(page);
    if (at) {
      await page.touchscreen.tap(at[0]!, at[1]!);
      return 'a tap on the edge';
    }
  }
  if (touch && screen % 3 === 1 && (await swipe(page))) return 'a swipe';
  if (!touch && screen % 3 === 1) {
    await page.locator('.player').focus();
    await page.keyboard.press('ArrowRight');
    return 'the right arrow key';
  }
  if (!touch && screen % 3 === 2) {
    const tile = page.locator(`.th[data-go="${screen + 1}"]`);
    if (await tile.isVisible()) {
      await tile.click();
      return 'its thumbnail';
    }
  }
  if (await button(page, 'next')) return 'the next button';
  // A phone has no buttons on the screen: the swipe is what is left.
  await swipe(page);
  return 'a swipe';
}

/** Waits until the sheet has come to its place: a loaded machine takes longer to bring it up than to add it to the page. */
const risen = (page: Page) =>
  waitFn(
    page,
    () =>
      !document
        .querySelector('.dt-layer')
        ?.getAnimations({ subtree: true })
        .some((a) => a.playState === 'running' && a.effect!.getComputedTiming().endTime !== Infinity),
    null,
    { timeout: 8000 },
  ).catch(() => {});

async function detail(win: Win, where: string): Promise<boolean> {
  const { page } = win;
  const found = page.locator('.stage .slide.on .dtl[data-d]:visible, .stage .slide.on [data-d]:visible');
  if (!(await found.count())) return false;
  const target = found.first();
  await (win.touch ? target.tap({ force: true }) : target.click({ force: true }));
  const sheet = page.locator('.dt-sheet');
  if (
    !(await sheet.waitFor({ timeout: 8000 }).then(
      () => true,
      () => false,
    ))
  ) {
    bad(`${win.tag} ${where}`, 'the detail did not open');
    return true;
  }
  await sleep(300);
  await risen(page);
  await win.check(`${where} detail`);
  await win.shot(`${where}-detail`);
  const cross = page.locator('.dt-x');
  await (win.touch ? cross.tap() : cross.click());
  await page
    .locator('.dt-layer')
    .waitFor({ state: 'detached', timeout: 8000 })
    .catch(() => bad(`${win.tag} ${where}`, 'the cross did not close the detail'));
  return true;
}

async function share(win: Win, where: string): Promise<void> {
  const { page } = win;
  const open = page.locator('.shr-btn[data-a="share"]');
  await (win.touch ? open.tap() : open.click());
  const made = await waitFn(
    page,
    () => {
      const img = document.querySelector<HTMLImageElement>('.sh-img');
      return !!img && !img.hidden && img.complete && img.naturalWidth > 0;
    },
    null,
    { timeout: 30000 },
  ).then(
    () => true,
    () => false,
  );
  if (!made) bad(`${win.tag} ${where}`, 'sharing produced no image');
  else {
    // The image has its size and something drawn on it.
    const img = await page.evaluate(async () => {
      const source = document.querySelector<HTMLImageElement>('.sh-img')!;
      await source.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 54;
      canvas.height = 96;
      const g = canvas.getContext('2d')!;
      g.drawImage(source, 0, 0, canvas.width, canvas.height);
      const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
      const colours = new Set<number>();
      for (let i = 0; i < data.length; i += 4) colours.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
      return { w: source.naturalWidth, h: source.naturalHeight, colours: colours.size };
    });
    if (img.w !== 1080 || img.h !== 1920) bad(`${win.tag} ${where}`, `the image is ${img.w}x${img.h}`);
    if (img.colours < 8) bad(`${win.tag} ${where}`, `the image has only ${img.colours} colours`);
  }
  await sleep(300);
  await risen(page);
  await win.check(`${where} share`);
  await win.shot(`${where}-share`);
  const cross = page.locator('.dt-x');
  await (win.touch ? cross.tap() : cross.click());
  await page
    .locator('.dt-layer')
    .waitFor({ state: 'detached', timeout: 8000 })
    .catch(() => bad(`${win.tag} ${where}`, 'the cross did not close the share sheet'));
}

export async function walkStory(win: Win, design: string): Promise<void> {
  const { page } = win;
  await page.goto(`${DEMO}/?design=${design}#/demo/person/wrapped/2026`);
  await page.locator('.stage .slide.on').waitFor({ timeout: 20000 });
  await sleep(800);
  const audio = await page.evaluate(() => typeof AudioContext === 'function');
  if (!audio) note(`${win.tag}: no audio in this engine, the music is not tried`);
  // The story advances by itself: paused, only what this test does moves it.
  await page.locator('.player [data-a="pp"]').first().dispatchEvent('click');
  if (!(await page.locator('.player.paused').count())) bad(`${win.tag} ${design}`, 'the story does not pause');
  const count = await page.locator('.stage .slide').count();
  let opened = false;
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    await arrived(page);
    await win.check(`${design} screen ${i}`);
    await win.shot(`${design}-${String(i).padStart(2, '0')}`);
    if (!opened) opened = await detail(win, `${design}-${i}`);
    if (i === 2) await share(win, `${design}-${i}`);
    if (i === count - 1) break;
    const how = await forward(win, i);
    used.add(how);
    if (!(await reaches(page, i + 1))) {
      bad(`${win.tag} ${design}`, `screen ${i} did not advance with ${how} (now ${await current(page)})`);
      await page.locator('.player [data-a="next"]').first().dispatchEvent('click');
      if (!(await reaches(page, i + 1))) break;
    }
  }
  if (!opened) bad(`${win.tag} ${design}`, 'no screen has a detail to open');
  console.log(`  ${win.tag} ${design}: ${count} screens, moved by ${[...used].join(', ')}`);
}
