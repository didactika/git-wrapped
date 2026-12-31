/** The language menu. */
import { sleep } from '../../utils/wait.ts';
import { base, fresh, ok, snap } from './context.ts';

export async function languageMenu(): Promise<void> {
  const { ctx, page } = await fresh({ tag: 'language' });
  await page.goto(base + '#/login');
  await sleep(1200);
  const btn = page.locator('.login-tools .menu-btn[aria-label^="Idioma"]');
  ok((await btn.count()) === 1, 'language: button with the accessible name “Idioma: Español (ES)”');
  ok(/ES/.test(await btn.innerText()), 'language: the button shows the code ES');
  await btn.click();
  await sleep(250);
  ok(
    (await page.locator('[role=menu] [role=menuitemradio]').count()) === 2,
    'language: the menu offers the languages of the configuration',
  );
  const names = await page.$$eval('[role=menu] .menu-item-label', (e) => e.map((x) => x.textContent));
  ok(names.includes('Español') && names.includes('English'), `language: each with its own name (${names})`);
  ok(
    await page.evaluate(() => document.activeElement?.getAttribute('aria-checked') === 'true'),
    'language: focus falls on the active language',
  );
  ok(
    (await page.locator('[role=menuitemradio][aria-checked=true]').count()) === 1,
    'language: the active one is checked',
  );
  await snap(page, 'menu-lang');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('End');
  ok(
    await page.evaluate(() => document.activeElement?.textContent?.includes('Español')),
    'language: End goes to the last one (order of the configuration)',
  );
  await page.keyboard.press('Escape');
  await sleep(200);
  ok(
    (await page.locator('[role=menu]').count()) === 0 &&
      (await page.evaluate(() => document.activeElement?.classList.contains('menu-btn'))),
    'language: Escape closes and returns focus to the button',
  );
  await btn.click();
  await sleep(150);
  await page.mouse.click(10, 400);
  await sleep(150);
  ok((await page.locator('[role=menu]').count()) === 0, 'language: pressing outside closes it');
  await btn.focus();
  await page.keyboard.press('ArrowDown');
  await sleep(200);
  ok((await page.locator('[role=menu]').count()) === 1, 'language: the down arrow opens the menu from the button');
  await page.keyboard.type('E');
  await sleep(100);
  ok(
    await page.evaluate(() => document.activeElement?.textContent?.startsWith('English')),
    'language: typing a letter jumps to the language that starts with it',
  );
  await page.keyboard.press('Enter');
  await sleep(500);
  ok(
    (await page.evaluate(() => document.documentElement.lang)) === 'en' &&
      /year in code/i.test((await page.locator('.login-intro h1').getAttribute('aria-label'))!),
    'language: choosing English changes the page at once',
  );
  ok(
    (await page.evaluate(() => localStorage.getItem('git-wrapped:lang'))) === 'en',
    'language: the choice is remembered',
  );
  await page.reload();
  await sleep(1200);
  ok((await page.evaluate(() => document.documentElement.lang)) === 'en', 'language: still in English after reloading');
  await ctx.close();
}
