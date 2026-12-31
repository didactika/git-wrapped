/** The theme button. */
import { sleep } from '../../utils/wait.ts';
import { base, fresh, ok, theme } from './context.ts';

export async function themeButton(): Promise<void> {
  const { ctx, page } = await fresh({ tag: 'theme' });
  // the theme is on the page before anything is painted
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      window.__themeAtLoad = document.documentElement.dataset.theme;
    });
  });
  await page.goto(base + '#/login');
  await sleep(1200);
  ok(
    (await page.evaluate(() => window.__themeAtLoad)) === 'light',
    'theme: the theme is already set when the page is read (no flash)',
  );
  const btn = page.locator('.login-tools .theme-btn');
  const stored = () => page.evaluate(() => localStorage.getItem('git-wrapped:theme'));
  const name = () => btn.getAttribute('aria-label');
  const box = (await btn.boundingBox())!;
  ok(
    box.width >= 40 && box.height >= 40 && box.width === box.height,
    `theme: a round button of at least 40 px (${box.width}x${box.height})`,
  );
  ok(
    (await name()) === 'Cambiar a tema oscuro' && (await btn.getAttribute('title')) === 'Cambiar a tema oscuro',
    'theme: the button says what it does',
  );
  await btn.click();
  await sleep(400);
  ok(
    (await theme(page)) === 'dark' && (await stored()) === 'dark',
    'theme: one press changes to dark and remembers it',
  );
  ok((await name()) === 'Cambiar a tema claro', 'theme: the name follows the theme');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  ok(bg === 'rgb(29, 33, 37)', `theme: the background is the Didactika dark one (${bg})`);
  await page.reload();
  await sleep(1200);
  ok(
    (await theme(page)) === 'dark' && (await page.evaluate(() => window.__themeAtLoad)) === 'dark',
    'theme: after reloading it is dark from the first instant',
  );
  const other = await ctx.newPage();
  await other.goto(base + '#/login');
  await sleep(1200);
  await btn.click();
  await sleep(400);
  ok(
    (await theme(page)) === 'light' && (await stored()) === null,
    'theme: back to the one of the system, nothing stays stored',
  );
  ok((await theme(other)) === 'light', 'theme: the other tab follows');
  await other.close();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page
    .waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 4000 })
    .catch(() => {});
  await sleep(300);
  ok(
    (await theme(page)) === 'dark' && (await name()) === 'Cambiar a tema claro',
    'theme: with nothing stored it follows the system, and the button with it',
  );
  await btn.click();
  await sleep(300);
  await page.emulateMedia({ colorScheme: 'light' });
  await sleep(300);
  await page.emulateMedia({ colorScheme: 'dark' });
  await sleep(300);
  ok(
    (await theme(page)) === 'light' && (await stored()) === 'light',
    'theme: a choice against the system stays when the system changes',
  );
  await ctx.close();
}
