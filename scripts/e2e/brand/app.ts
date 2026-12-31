/** The app in both themes: cover, journey, story and admin. */
import { sleep } from '../../utils/wait.ts';
import { base, fresh, hscroll, ok, SIZES, snap, theme } from './context.ts';

export async function appScreens(): Promise<void> {
  for (const scheme of ['light', 'dark']) {
    const { ctx, page } = await fresh({ colorScheme: scheme, tag: `app ${scheme}` });
    await page.goto(base + '#/demo/person');
    await sleep(2600);
    ok(
      (await page.locator('.topbar .theme-btn').count()) === 1 && (await page.locator('.topbar .menu').count()) === 1,
      `app ${scheme}: the top bar has the theme button and the language menu`,
    );
    ok((await page.locator('.topbar select').count()) === 0, `app ${scheme}: the native language select is gone`);
    const pages = [
      ['home', '#/home'],
      ['journey', '#/journey'],
      ['wrapped', '#/wrapped'],
      ['admin-overview', '#/demo/admin'],
      ['admin-data', '#/admin/data'],
      ['admin-studio', '#/admin/studio'],
      ['admin-signin', '#/admin/signin'],
      ['admin-sync', '#/admin/sync'],
    ];
    for (const [name, hash] of pages) {
      if (name === 'admin-overview') {
        await page.goto(base + hash);
      } else
        await page.evaluate((h) => {
          location.hash = h;
        }, hash);
      await sleep(2200);
      ok((await hscroll(page)) <= 0, `${name} ${scheme}: no horizontal scroll`);
      await snap(page, `${name}-${scheme}`);
    }
    // switching from the top bar works on a signed-in screen too
    await page.evaluate(() => {
      location.hash = '#/home';
    });
    await sleep(1200);
    await page.locator('.topbar .theme-btn').click();
    await sleep(400);
    ok(
      (await theme(page)) === (scheme === 'light' ? 'dark' : 'light'),
      `app ${scheme}: the button of the top bar changes the theme`,
    );
    await ctx.close();
  }
  for (const [w, h] of SIZES) {
    const { ctx, page } = await fresh({ viewport: { width: w, height: h }, tag: `home ${w}` });
    await page.goto(base + '#/demo/person');
    await sleep(2400);
    ok((await hscroll(page)) <= 0, `home ${w}px: no horizontal scroll`);
    const top = await page.$eval('.topbar-in', (e) => ({ over: e.scrollWidth > e.clientWidth + 1 }));
    ok(!top.over, `home ${w}px: the top bar fits`);
    await snap(page, `home-${w}`);
    await ctx.close();
  }
}
