/** Small things of the screens: menus at the edge, rules of the product in their editor, names of emblems and card heads. */
import type { Browser, Page } from '../../utils/playwright.types.ts';
import { bad, ok, REAL, DEMO } from './config.ts';
import { mockGithub } from './github.ts';
import { closeEditor, go, ruleName, section, shot } from './page.ts';
import { adminSession, session } from './session.ts';

/** Every drawn shape sits in the middle of its button: the same room left and right, the same above and below, never outside. */
async function shapesCentred(page: Page, at: string): Promise<void> {
  const off = await page
    .getByRole('radiogroup', { name: 'Shape' })
    .getByRole('radio')
    .evaluateAll((list) =>
      list
        .map((button) => {
          const b = button.getBoundingClientRect();
          const d = button.firstElementChild!.getBoundingClientRect();
          const [l, r, t, u] = [d.left - b.left, b.right - d.right, d.top - b.top, b.bottom - d.bottom];
          return Math.abs(l - r) > 1 || Math.abs(t - u) > 1 || Math.min(l, r, t, u) < 0
            ? `${button.getAttribute('aria-label')} ${[l, r, t, u].map(Math.round).join('/')}`
            : '';
        })
        .filter(Boolean),
    );
  if (off.length) bad('shapes', `off centre at ${at}: ${off.join(', ')}`);
  else ok(`shapes: centred in their buttons at ${at}`);
}

/** Small things of the screens: menus at the edge, rules of the product in their editor, names of emblems and the head of a card. */
export async function details(browser: Browser): Promise<void> {
  for (const w of [360, 420, 768, 1280])
    for (const scheme of ['light', 'dark']) {
      const s = await session(browser, { w, scheme, seed: adminSession() });
      const { page } = s;
      await mockGithub(page, {});
      const snap = async (name: string) => {
        if (w === 360 || w === 1280) await shot(page, `details-${w}-${scheme}-${name}`);
      };
      const at = `${w}px ${scheme}`;

      await go(page, REAL, '#/admin/studio');
      await page.waitForSelector('.gallery');
      await page.getByRole('button', { name: 'More actions' }).click();
      await page.waitForSelector('.menu-list');
      await page.waitForTimeout(350);
      await snap('menu');
      const list = await page.locator('.menu-list').boundingBox();
      if (list!.x < 0 || list!.x + list!.width > w)
        bad('menu', `at ${at} it overflows: ${Math.round(list!.x)}..${Math.round(list!.x + list!.width)}`);
      else ok(`menu: whole at ${at}`);
      await page.keyboard.press('Escape');

      for (const [id, name, kind] of [
        ['palindrome', 'Palindrome hour', 'badge'],
        ['cartographer', 'Cartographer', 'archetype'],
      ]) {
        await go(page, REAL, `#/admin/studio/${kind}:${id}`);
        await page.waitForSelector('.modal');
        await page.waitForTimeout(350);
        await snap(`builtin-${kind}`);
        // the preview names the badge: beside the form, or in the strip above it where there is no room
        const shown =
          kind === 'badge'
            ? await page.locator('.modal .badge-name:visible, .modal .ed-strip-name:visible').first().innerText()
            : name;
        const got = [
          await (await ruleName(page, 'EN')).inputValue(),
          await (await ruleName(page, 'ES')).inputValue(),
          shown,
        ];
        const errors = await page.locator('.modal .form-error').count();
        if (kind === 'badge') await shapesCentred(page, at);
        if (got[0] !== name || !got[1] || got[2] !== name || errors)
          bad('product rule', `${id} at ${at}: ${JSON.stringify(got)}, ${errors} errors`);
        else ok(`product rule: ${id} with its names at ${at}`);
        await closeEditor(page, 'Save');
        const draft = await page.evaluate(() => sessionStorage.getItem('gw:draft'));
        if (draft && draft !== '[]') bad('product rule', `saving without changes writes: ${draft.slice(0, 200)}`);
        else ok(`product rule: saving without changes writes nothing (${at})`);
      }

      await go(page, REAL, '#/admin/studio/archetype:cartographer');
      await page.waitForSelector('.modal');
      const figures = page.getByRole('radiogroup', { name: 'Figure' }).getByRole('radio');
      await figures.first().scrollIntoViewIfNeeded();
      await snap('emblems');
      const options = await figures.evaluateAll((list) => list.map((o) => o.getAttribute('aria-label') || ''));
      if (!options.length || options.some((o) => !o || o[0] !== o[0].toUpperCase())) bad('emblems', `${options}`);
      else ok(`emblems: with a name at ${at}`);
      await s.ctx.close();

      const es = await session(browser, { w, scheme, locale: 'es-ES', seed: adminSession() });
      await mockGithub(es.page, {});
      await go(es.page, REAL, '#/admin');
      await es.page.waitForSelector('.card-access');
      const card = es.page.locator('.card-access');
      await card.scrollIntoViewIfNeeded();
      if (w === 360 || w === 1280) await shot(es.page, `details-${w}-${scheme}-providers`);
      const off = await card.evaluate((el) => {
        const t = el.querySelector<HTMLElement>('.card-title')!.getBoundingClientRect();
        const b = el.querySelector<HTMLElement>('.card-actions')!.getBoundingClientRect();
        return [b.top >= t.bottom, b.right > el.getBoundingClientRect().right];
      });
      if (off[0] || off[1]) bad('sign-in card', `at ${at}: ${off}`);
      else ok(`sign-in card: one line at ${at}`);
      for (const e of [...s.errors, ...es.errors].filter(
        (e) => !/Refused to connect|auth\.example\.org|status of 404/.test(e),
      ))
        bad(`details ${at}`, e);
      await es.ctx.close();
    }
}
