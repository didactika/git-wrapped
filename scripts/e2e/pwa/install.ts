/** The install invitation: Chromium, already installed, iOS and Firefox, with screenshots at three widths. */
import { sleep } from '../../utils/wait.ts';
import type { ContextOptions } from '../../utils/playwright.types.ts';
import { base } from './config.ts';
import { BIP, demo, FIREFOX, IPHONE, ok, open, shot } from './context.ts';

export async function cover(o: ContextOptions, scheme = 'light', locale = 'es-ES') {
  const r = await open({ colorScheme: scheme, locale, ...o }, 'install');
  await demo(r.page);
  return r;
}

/** The invitation in each browser, where it may show and where it must not. */
export async function installInvitation(): Promise<void> {
  {
    // Chromium: browser prompt, card after the first interaction, install.
    const { ctx, page } = await cover({}, 'light', 'es-ES');
    await page.evaluate(BIP);
    ok(
      await page.isVisible('[data-action="install-entry"]'),
      'with the browser prompt “Instalar app” appears in the top bar',
    );
    ok(!(await page.isVisible('[data-region="install-card"]')), 'the card does not appear before touching the page');
    await page.keyboard.press('Shift');
    await sleep(1700);
    ok(
      await page.isVisible('[data-region="install-card"]'),
      'after the first interaction the card appears on the home',
    );
    const txt = await page.textContent('[data-region="install-card"]');
    ok(
      /Instala git-wrapped demo y ábrelo como una app/.test(txt ?? ''),
      `text of the card: “${(txt ?? '').slice(0, 70)}…”`,
    );
    await shot(page, 'card-1280-light-es');
    await page.keyboard.press('Escape');
    await sleep(300);
    ok(!(await page.isVisible('[data-region="install-card"]')), 'Escape dismisses the card (“Ahora no”)');
    ok(
      await page.evaluate(() => {
        const n = JSON.parse(localStorage.getItem('git-wrapped:install') || '{}');
        return n.until > Date.now() + 6 * 86400000 && n.never === false;
      }),
      'the dismissal is remembered for some days in localStorage',
    );
    ok(await page.isVisible('[data-action="install-entry"]'), 'the fixed entry is still there after dismissing');
    await page.reload();
    await page.waitForSelector('#home-h');
    await page.evaluate(BIP);
    await page.keyboard.press('Shift');
    await sleep(1700);
    ok(
      !(await page.isVisible('[data-region="install-card"]')),
      'after reloading, the dismissed card does not come back',
    );
    // The button of the entry installs with the browser prompt.
    await page.click('[data-action="install-entry"]');
    await sleep(300);
    ok(
      await page.evaluate(() => window.__prompted === 1),
      'the “Instalar app” button opens the browser install prompt',
    );
    ok(!(await page.isVisible('[data-action="install-entry"]')), 'after installing, the entry disappears');
    await ctx.close();
  }
  {
    // “Do not show again”, appinstalled and already installed.
    const { ctx, page } = await cover({}, 'light', 'en-US');
    await page.evaluate(BIP);
    await page.keyboard.press('Shift');
    await sleep(1700);
    await page.click('[data-action="never"]');
    await sleep(200);
    ok(
      await page.evaluate(() => JSON.parse(localStorage.getItem('git-wrapped:install')!).never === true),
      '“Don’t show this again” is stored',
    );
    await page.reload();
    await page.waitForSelector('#home-h');
    await page.evaluate(BIP);
    await page.keyboard.press('Shift');
    await sleep(1700);
    ok(
      !(await page.isVisible('[data-region="install-card"]')) &&
        (await page.isVisible('[data-action="install-entry"]')),
      'after “do not show again” there is no card, but the entry stays',
    );
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await sleep(200);
    ok(!(await page.isVisible('[data-action="install-entry"]')), 'appinstalled hides the entry');
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ locale: 'en-US' }, 'standalone');
    await page.addInitScript(() => {
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) =>
        /display-mode:\s*standalone/.test(q)
          ? {
              matches: true,
              media: q,
              addEventListener() {},
              removeEventListener() {},
              addListener() {},
              removeListener() {},
              onchange: null,
              dispatchEvent: () => false,
            }
          : mm(q);
    });
    await demo(page);
    await page.evaluate(BIP);
    await page.keyboard.press('Shift');
    await sleep(1700);
    ok(
      !(await page.isVisible('[data-region="install-card"]')) &&
        !(await page.isVisible('[data-action="install-entry"]')),
      'already installed (display-mode: standalone) nothing is offered',
    );
    await ctx.close();
  }
  {
    // Do not disturb on sign-in or inside the story, nor with the version notice in the story.
    const { ctx, page } = await open({ locale: 'es-ES' }, 'routes');
    await page.goto(base);
    await page.waitForSelector('#app *');
    await page.evaluate(BIP);
    await page.keyboard.press('Shift');
    await sleep(1700);
    ok(!(await page.isVisible('[data-region="install-card"]')), 'the card does not appear on sign-in');
    await demo(page);
    await page.evaluate(BIP);
    await page.keyboard.press('Shift');
    await sleep(1700);
    ok(await page.isVisible('[data-region="install-card"]'), 'it does on the home');
    await page.evaluate(() => {
      location.hash = '#/wrapped';
    });
    await sleep(800);
    ok(!(await page.isVisible('[data-region="install-card"]')), 'it disappears inside the story');
    await page.evaluate(() => {
      location.hash = '#/journey';
    });
    await sleep(600);
    ok(!(await page.isVisible('[data-region="install-card"]')), 'nor on the journey');
    await ctx.close();
  }
  {
    // iOS and Firefox.
    const { ctx, page } = await cover(
      { userAgent: IPHONE, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
      'light',
      'es-ES',
    );
    ok(
      await page.isVisible('[data-action="install-entry"]'),
      'iOS: the “Instalar app” entry is available without a browser prompt',
    );
    await page.keyboard.press('Shift');
    await page.touchscreen.tap(200, 500);
    await sleep(1700);
    ok(
      await page.isVisible('[data-region="install-card"] [data-action="how"]'),
      'iOS: the card offers “Cómo instalar”',
    );
    await page.click('[data-action="how"]');
    await page.waitForSelector('[data-region="install-sheet"]');
    const steps = await page.$$eval('.pwa-step', (n) => n.length);
    const arts = await page.$$eval('.pwa-step svg.pwa-art', (n) => n.length);
    ok(steps === 3 && arts === 3, `iOS: the sheet explains three illustrated steps (${steps}/${arts})`);
    ok(
      await page.evaluate(() => document.activeElement?.getAttribute('data-action') === 'close'),
      'iOS: focus moves into the sheet',
    );
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    ok(
      await page.evaluate(() => !!document.activeElement?.closest('[data-region="install-sheet"]')),
      'iOS: focus does not leave the sheet with Tab',
    );
    await shot(page, 'ios-sheet-390-light-es');
    await page.keyboard.press('Escape');
    await sleep(200);
    ok(!(await page.isVisible('[data-region="install-sheet"]')), 'iOS: Escape closes the sheet');
    await ctx.close();
  }
  {
    const { ctx, page } = await cover({ userAgent: FIREFOX }, 'light', 'en-US');
    await page.click('[data-action="install-entry"]');
    await page.waitForSelector('[data-region="install-sheet"]');
    const t = await page.textContent('[data-region="install-sheet"]');
    ok(/Firefox on a computer does not install web apps/.test(t ?? ''), 'desktop Firefox: says it cannot be installed');
    await page.keyboard.press('Shift');
    await sleep(1700);
    await page.keyboard.press('Escape');
    await sleep(200);
    ok(!(await page.isVisible('[data-region="install-card"]')), 'desktop Firefox: the card never invites');
    await ctx.close();
  }
}

/** Screenshots of the card and the iOS sheet: 1440, 420, 360, light and dark. */
export async function installScreens(): Promise<void> {
  for (const scheme of ['light', 'dark'])
    for (const w of [1440, 420, 360]) {
      const mobile = w < 800;
      const vp = { width: w, height: mobile ? 800 : 900 };
      const a = await cover({ viewport: vp, hasTouch: mobile, isMobile: mobile }, scheme, 'es-ES');
      await a.page.evaluate(BIP);
      await a.page.keyboard.press('Shift');
      await sleep(1700);
      ok(await a.page.isVisible('[data-region="install-card"]'), `card at ${w}px in ${scheme}`);
      const over = await a.page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      ok(!over, `card at ${w}px in ${scheme}: no horizontal scroll`);
      await shot(a.page, `card-${w}-${scheme}`);
      await a.ctx.close();
      const b = await cover({ viewport: vp, userAgent: IPHONE, hasTouch: mobile, isMobile: mobile }, scheme, 'es-ES');
      await b.page.click('[data-action="install-entry"]');
      await b.page.waitForSelector('[data-region="install-sheet"]');
      await sleep(500);
      const fits = await b.page.evaluate(() => {
        const r = document.querySelector<HTMLElement>('.pwa-sheet')!.getBoundingClientRect();
        return r.right <= innerWidth + 0.5 && r.left >= -0.5;
      });
      ok(fits, `iOS sheet at ${w}px in ${scheme}: fits the width`);
      await shot(b.page, `ios-sheet-${w}-${scheme}`);
      await b.ctx.close();
    }
}
