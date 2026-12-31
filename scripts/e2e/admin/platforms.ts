/** Every platform: its account form, its source form and its sign-in form, plus the lists with accounts of several servers. */
import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator } from '../../utils/playwright.types.ts';
import { audit } from './audit.ts';
import { bad, ok, OUT, REAL } from './config.ts';
import { mockGithub } from './github.ts';
import { click, go } from './page.ts';
import { ACCOUNT_CASES, LONG, MANY, PLATFORM_CONFIG, SIGNIN_NAMES, SOURCE_NAMES } from './platform-cases.ts';
import { adminSession, session } from './session.ts';

export async function platforms(browser: Browser, w: number, scheme: string, locale = 'en-US'): Promise<void> {
  const en = locale.startsWith('en');
  const tag = `${w}-${scheme}${en ? '' : '-es'}`;
  const dir = path.join(OUT, tag);
  fs.mkdirSync(dir, { recursive: true });
  const s = await session(browser, { w, h: w < 500 ? 800 : 900, scheme, locale, seed: adminSession() });
  const { page } = s;
  await mockGithub(page, { config: PLATFORM_CONFIG });
  await page.route('**/data/index.json', async (route) => {
    const res = await route.fetch();
    const rows = await res.json();
    rows[0] = { ...rows[0], name: LONG, accounts: [...rows[0].accounts, ...MANY] };
    await route.fulfill({ response: res, json: rows });
  });
  const snap = async (name: string) => {
    await page.screenshot({ path: path.join(dir, `${name}.png`) });
    await audit(page, `${tag} ${name}`, w);
  };
  /** A dialog taller than the screen is seen whole: the window grows while it is captured. */
  const tall = async (name: string) => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: w, height: 1900 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(dir, `${name}.png`) });
    await audit(page, `${tag} ${name}`, w);
    await page.setViewportSize(size!);
  };
  const choose = async (field: Locator, option: string) => {
    await field.locator('button.select-btn').click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };

  await go(page, REAL, '#/admin/people');
  await page.waitForSelector('.dtable');
  await snap('people');
  await go(page, REAL, `#/admin/people/org-0`);
  await page.waitForSelector('.drawer');
  await page.waitForTimeout(300);
  await tall('drawer-accounts');
  if (en) {
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    const form = page.locator('.acct-form');
    const select = form.locator('.select-field');
    await select.locator('button.select-btn').click();
    await tall('account-platforms');
    await page.keyboard.press('Escape');
    for (const [name, id, good, wrong] of ACCOUNT_CASES) {
      await choose(select, name);
      const host = form.locator('.host-field input');
      const login = form.locator('input.form-control').nth((await host.count()) ? 1 : 0);
      await login.fill(wrong);
      await form.scrollIntoViewIfNeeded();
      await tall(`account-${id}-error`);
      await login.fill(good);
      if (await host.count()) {
        const chip = form.locator('.host-field .chip').first();
        if (await chip.count()) await chip.click();
        else await host.fill(`${id}.example.com`);
      }
      if (id === 'azure-devops') {
        await form.getByLabel('Directory (tenant) ID').fill('123');
        await tall(`account-${id}-identity-error`);
        await form.getByLabel('Directory (tenant) ID').fill('');
      }
      await tall(`account-${id}`);
      if (await page.getByRole('button', { name: 'Add to the changes' }).isDisabled())
        bad(tag, `does not let the account of ${id} be added`);
    }
    await page.keyboard.press('Escape');
    // the assistant with accounts of several platforms
    await go(page, REAL, '#/admin/people/new');
    await page.waitForSelector('.modal');
    await page.getByLabel('Name shown').fill(LONG);
    await click(page, 'button', 'Next');
    const wiz = page.locator('.modal');
    for (const [name, server, login] of [
      ['Gitea', 'git.one.test', 'zoe'],
      ['Gitea', 'git.two.test', 'zoe'],
      ['Git (e-mail address)', null, 'zoe.tester.with.a.long.address@engineering.example.com'],
    ]) {
      await choose(wiz.locator('.select-field').first(), name!);
      if (server) await wiz.locator('.host-field input').fill(server);
      await wiz
        .locator('.acct-form input.form-control')
        .nth(server ? 1 : 0)
        .fill(login!);
      await wiz.getByRole('button', { name: 'Add', exact: true }).click();
    }
    await tall('wizard-accounts');
    await click(page, 'button', 'Next');
    await click(page, 'button', 'Next');
    await tall('wizard-review');
    await click(page, 'button', 'Add to the changes');
  }
  // merge
  await go(page, REAL, '#/admin/people');
  await page.waitForSelector('.dtable');
  await page
    .getByRole('button', { name: en ? 'Merge people' : 'Fusionar personas' })
    .first()
    .click();
  await page.waitForSelector('.modal');
  const selects = page.locator('.modal .select-field');
  await selects.nth(1).locator('button.select-btn').click();
  await tall('merge-options');
  await page.locator('.modal [role=option]').nth(1).click();
  await tall('merge');
  await page.keyboard.press('Escape');
  // the filter of accounts
  if (en) {
    // a phone folds the filters into one button, and so does the width beside the sidebar when there are five of them
    const folded = page.locator('.adm-toolbar .filters-toggle');
    if (await folded.isVisible()) await folded.click();
    await page
      .locator('#ppl-filters')
      .getByRole('button', { name: /^Accounts/ })
      .first()
      .click();
    await tall('people-filter');
    await page.keyboard.press('Escape');
  }
  // sources
  await go(page, REAL, '#/admin/data');
  await page.waitForSelector('.source-list');
  await page.locator('.source-list').first().scrollIntoViewIfNeeded();
  await tall('sources'); // the sources; the credentials are listed after them
  if (en) {
    await page.getByRole('button', { name: 'Add a source' }).first().click();
    await page.waitForSelector('.modal');
    const modal = page.locator('.modal');
    for (const name of SOURCE_NAMES) {
      await choose(modal.locator('.select-field').first(), name);
      await tall(
        `source-${name
          .replace(/[^A-Za-z]+/g, '-')
          .replace(/-$/, '')
          .toLowerCase()}`,
      );
    }
    // errors of a source
    await choose(modal.locator('.select-field').first(), 'Gitea');
    // the variable is under “advanced”
    await modal.locator('summary', { hasText: 'Change the variable name' }).click();
    await modal.getByLabel('Server', { exact: true }).fill('not a host');
    await modal.getByLabel('Variable name').fill('not valid');
    await tall('source-errors');
    await modal.getByLabel('Server', { exact: true }).fill('git.two.test');
    await modal.getByLabel('Variable name').fill('GITEA_TOKEN');
    await modal.getByLabel('Organizations or users').fill('core,');
    if (await page.getByRole('button', { name: 'Save source' }).isDisabled())
      bad(tag, 'does not let the Gitea source be saved');
    await page.getByRole('button', { name: 'Save source' }).click();
    await page.waitForTimeout(200);
    // edit a source of another platform
    await page.getByRole('button', { name: /Edit .*a-repository/ }).click();
    await page.waitForSelector('.modal');
    await tall('source-edit-git-remote');
    await page.keyboard.press('Escape');
  }
  // sign-in
  await go(page, REAL, '#/admin/signin');
  await page.waitForSelector('.pcard');
  await tall('signin');
  if (en) {
    for (const name of SIGNIN_NAMES) {
      const id = name
        .replace(/[^A-Za-z]+/g, '-')
        .replace(/-$/, '')
        .toLowerCase();
      await go(page, REAL, '#/admin/signin/new');
      await page.waitForSelector('.modal');
      const radio = page.getByRole('radio', { name: new RegExp(`^${name}`) });
      await radio.check({ force: true });
      if (name === 'GitHub') await tall('signin-wizard-1');
      await click(page, 'button', 'Next');
      await tall(`signin-${id}-2`);
      await click(page, 'button', 'Next');
      const modal = page.locator('.modal');
      if (await modal.locator('.host-field input').count())
        await modal.locator('.host-field input').fill(`${id}.example.com`);
      if (
        (await modal.getByLabel('Sign-in service address').count()) &&
        !['Gitea', 'Forgejo', 'Codeberg'].includes(name)
      )
        await modal.getByLabel('Sign-in service address').fill('https://auth.example.org');
      await modal.getByLabel('Client ID').fill('abc123');
      await tall(`signin-${id}-3`);
      await click(page, 'button', 'Next');
      await tall(`signin-${id}-4`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('.modal', { state: 'detached' });
    }
  }
  for (const e of s.errors.filter(
    (x) => !/Refused to connect|auth\.example\.org|gitlab\.example\.com|status of 404/.test(x),
  ))
    bad(tag, e);
  await s.ctx.close();
  ok(`plataformas ${tag}`);
}
