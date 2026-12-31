/** Who may open the administration, the double role of the demo and its saving. */
import type { Browser } from '../../utils/playwright.types.ts';
import { bad, DEMO, ok } from './config.ts';
import { go, settle } from './page.ts';
import { session } from './session.ts';

export async function accessFlows(browser: Browser, w: number): Promise<void> {
  // ---- permissions
  {
    const s = await session(browser, { w });
    await go(s.page, DEMO, '#/demo/person');
    for (const h of [
      '#/admin',
      '#/admin/people',
      '#/admin/data',
      '#/admin/studio/new',
      '#/admin/signin',
      '#/admin/sync',
      '#/admin/changes',
    ]) {
      await s.page.evaluate((x) => {
        location.hash = x;
      }, h);
      await s.page.waitForTimeout(300);
      const hash = await s.page.evaluate(() => location.hash);
      const adm = await s.page.locator('.adm, [data-page-title]').count();
      if (!/^#\/home/.test(hash) || adm) bad('permissions', `the person saw ${h} (ended at ${hash})`);
    }
    ok('the person opens no administration page');
    await s.ctx.close();
  }
  // ---- demo: dual role and switcher
  {
    const s = await session(browser, { w });
    const { page } = s;
    await go(page, DEMO, '#/demo/admin');
    await page.waitForSelector('.adm');
    if (!/#\/admin$/.test(await page.evaluate(() => location.hash)))
      bad('dual role', 'the demo administrator does not reach the dashboard');
    const sw = page.locator('.topbar .btn-group button');
    if ((await sw.count()) !== 2) bad('dual role', 'the switcher is missing');
    else {
      await sw.nth(1).click();
      await page.waitForSelector('text=Demo', { timeout: 8000 }).catch(() => {});
      if (!/#\/home/.test(await page.evaluate(() => location.hash))) bad('dual role', 'does not switch to Mi Wrapped');
      await page.goto(`${DEMO}/`);
      await settle(page);
      await page.waitForTimeout(800);
      if (!/#\/home/.test(await page.evaluate(() => location.hash)))
        bad('dual role', `does not remember the last choice (${await page.evaluate(() => location.hash)})`);
      await page.locator('.topbar .btn-group button').nth(0).click();
      await page.waitForSelector('.adm');
      ok('the Administración / Mi Wrapped switcher remembers the choice');
    }
    await page.getByRole('link', { name: 'Watch my Wrapped' }).first().click();
    await page.waitForTimeout(500);
    if (!/#\/wrapped/.test(await page.evaluate(() => location.hash)))
      bad('dual role', 'the Tu Wrapped card does not open the Wrapped');
    await s.ctx.close();
  }
  // ---- demo: it saves as it goes, keeps a history in the tab and calls no service
  try {
    const s = await session(browser, { w });
    const { page } = s;
    const away: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith(DEMO) && !/^(data|blob):/.test(r.url())) away.push(r.url());
    });
    await go(page, DEMO, '#/demo/admin');
    await page.waitForSelector('.adm');
    await go(page, DEMO, '#/admin/settings');
    await page.getByLabel('Site name').waitFor();
    const before = await page.getByLabel('Site name').inputValue();
    await page.getByLabel('Site name').fill('Demo renamed');
    await page.getByLabel('Site name').press('Tab');
    await page.locator('.pending-pill', { hasText: 'Saved' }).waitFor({ timeout: 10000 });
    if (
      await page
        .locator('.topbar')
        .getByRole('button', { name: /^(Undo|Redo)$/ })
        .count()
    )
      bad('demo saving', 'undo and redo are offered where it saves');
    await go(page, DEMO, '#/admin/changes');
    await page.locator('.changes li').nth(1).waitFor();
    const saved = await page.locator('.changes li').count();
    await page.getByRole('button', { name: 'Restore' }).last().click();
    await page.waitForSelector('[role=alertdialog]');
    await page.getByRole('button', { name: 'Restore' }).last().click();
    await page.locator('.changes li').nth(saved).waitFor({ timeout: 10000 });
    await go(page, DEMO, '#/admin/settings');
    await page.getByLabel('Site name').waitFor();
    await page.waitForTimeout(300);
    const after = await page.getByLabel('Site name').inputValue();
    if (after !== before) bad('demo saving', `restoring leaves “${after}”, it was “${before}”`);
    else ok('demo: saves, lists the save and restores it');
    // once a change of the years is saved, no page speaks of it as pending
    await go(page, DEMO, '#/admin/years');
    await page.locator('.years-table .switch input').nth(1).click({ force: true });
    await page.locator('.pending-pill', { hasText: 'Saved' }).waitFor({ timeout: 10000 });
    for (const hash of ['#/admin/years', '#/admin/data', '#/admin']) {
      await go(page, DEMO, hash);
      await page.waitForTimeout(300);
      const said = (await page.locator('.adm').innerText()).match(/pending change|After these changes/i);
      if (said) bad('demo saving', `${hash} still says “${said[0]}” after saving`);
    }
    if (away.length) bad('demo saving', `calls outside the site: ${away.slice(0, 3).join(' ')}`);
    else ok('demo: calls no service');
    // The demonstration asks for data/credentials.json, which it does not publish (didactika/git-wrapped#92 removes the request).
    for (const e of s.errors.filter((e) => !/status of 404/.test(e))) bad('demo saving', e);
    await s.ctx.close();
  } catch (e) {
    bad(
      'demo saving',
      String((e as Error).message)
        .replace(/\s+/g, ' ')
        .slice(0, 300),
    );
  }
}
