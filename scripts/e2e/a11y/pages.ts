/** Sign-in, home, the statistics, and every page of the administration with its dialogs. */
import { sleep } from '../../utils/wait.ts';
import type { Browser, Locator, Page } from '../../utils/playwright.types.ts';
import { nameless } from '../admin/audit.ts';
import { adminSession, SEED_OPS, session } from '../admin/session.ts';
import { mockGithub, type GithubState } from '../admin/github.ts';
import { settle } from '../admin/page.ts';
import { axe, bad, DEMO, REAL } from './config.ts';
import { dialog } from './dialog.ts';

async function check(page: Page, where: string): Promise<void> {
  await sleep(600);
  await axe(page, where);
  for (const m of await nameless(page)) bad(where, m);
}

export async function pages(browser: Browser, scheme: string): Promise<void> {
  const visit = async (base: string, hash: string, where: string, selector: string) => {
    const s = await session(browser, { w: 1280, h: 800, scheme });
    await s.page.goto(`${base}/${hash}`);
    await s.page.locator(selector).first().waitFor({ timeout: 20000 });
    await s.page
      .locator('.skeleton[aria-busy="true"]')
      .first()
      .waitFor({ state: 'detached', timeout: 15000 })
      .catch(() => {});
    await sleep(1500);
    await check(s.page, `${where} ${scheme}`);
    for (const e of s.errors.filter((e) => !/Refused to connect|status of 404/.test(e))) bad(where, e);
    await s.ctx.close();
  };
  await visit(DEMO, '#/login', 'sign-in of the demonstration', 'main');
  await visit(REAL, '#/login', 'sign-in', 'main');
  await visit(DEMO, '#/demo/person/home', 'home', 'main');
  await visit(DEMO, '#/demo/person/journey', 'statistics', 'main');
}

export async function administration(browser: Browser, scheme: string): Promise<void> {
  for (const [mode, base] of [
    ['demo', DEMO],
    ['real', REAL],
  ] as const) {
    const real = mode === 'real';
    const s = await session(browser, {
      w: 1280,
      h: 800,
      scheme,
      seed: real ? { ...adminSession(), 'gw:draft': SEED_OPS } : { 'gw:draft': SEED_OPS },
    });
    const { page } = s;
    const api: GithubState = {};
    await mockGithub(page, api);
    await page.goto(`${base}/${real ? '#/admin' : '#/demo/admin'}`);
    await settle(page);
    const go = async (hash: string) => {
      await page.goto(`${base}/${hash}`);
      await settle(page);
    };
    const tag = (name: string) => `${mode} ${name} ${scheme}`;
    // What opens a dialog is a button, or a link when the dialog has an address of its own.
    const button = (name: string | RegExp): Locator =>
      page.getByRole('button', { name }).or(page.getByRole('link', { name })).first();
    // In the demonstration every page is measured; the instance with providers adds what only it has.
    for (const name of real ? ['signin', 'changes', 'sync'] : ADMIN) {
      await go(name === 'dashboard' ? '#/admin' : `#/admin/${name}`);
      await check(page, tag(name));
    }
    if (!real) {
      await go('#/admin/people');
      await dialog(page, tag('add person'), button(/Add a person/));
      await go('#/admin/data');
      await dialog(page, tag('add source'), button('Add a source'));
      await dialog(page, tag('list of repositories'), button('See the list'));
      await go('#/admin/studio');
      await dialog(page, tag('new badge'), button(/New badge/));
      await page.getByRole('tab', { name: /Archetypes/ }).click();
      await dialog(page, tag('new archetype'), button(/New archetype/));
      await button('More actions').focus();
      await page.keyboard.press('Enter');
      await dialog(
        page,
        tag('import rules'),
        page.getByRole('menuitem', { name: 'Import rules' }),
        button('More actions'),
      );
      await go('#/admin/signin');
      await dialog(page, tag('add provider'), button('Add a provider'));
      await go('#/admin/changes');
      await page.locator('.changes li').nth(1).waitFor();
      await dialog(page, tag('restore'), button('Restore'));
    }
    for (const e of s.errors.filter(
      (e) => !/Refused to connect|auth\.example\.org|gitlab\.example\.com|status of 404/.test(e),
    ))
      bad(tag('pages'), e);
    await s.ctx.close();
  }
}

const ADMIN = ['dashboard', 'people', 'data', 'years', 'settings', 'studio', 'signin', 'sync', 'changes'];
