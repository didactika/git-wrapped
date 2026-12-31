/** The walk: every page and every dialog, at one width and one scheme. */
import type { Browser } from '../../utils/playwright.types.ts';
import { audit, nameless } from './audit.ts';
import { bad, ok } from './config.ts';
import { mockGithub, type GithubState } from './github.ts';
import { click, go, pick, settle, shot, shotFull } from './page.ts';
import { adminSession, SEED_OPS, session } from './session.ts';

export async function walk(
  browser: Browser,
  mode: string,
  base: string,
  w: number,
  scheme: string,
  locale: string,
): Promise<void> {
  const tag = `${mode}-${locale.slice(0, 2)}-${w}-${scheme}`;
  const real = mode === 'real';
  const en = locale.startsWith('en');
  const api: GithubState = {};
  const s = await session(browser, {
    w,
    scheme,
    locale,
    seed: real ? { ...adminSession(), 'gw:draft': SEED_OPS } : { 'gw:draft': SEED_OPS },
  });
  const { page } = s;
  // The demo also asks GitHub about new accounts: without mocking it, the test depends on the API quota.
  await mockGithub(page, api);
  const start = real ? '#/admin' : '#/demo/admin';
  const open = async (hash: string, name: string, fn?: () => Promise<unknown>) => {
    await go(page, base, hash);
    if (fn) await fn();
    await shot(page, `${tag}-${name}`);
    await audit(page, `${tag} ${name}`, w);
  };
  await page.goto(`${base}/${start}`);
  await settle(page);
  await page.waitForSelector('.adm');
  await page.waitForTimeout(500);
  await shot(page, `${tag}-01-dashboard`);
  await audit(page, `${tag} dashboard`, w);
  await shotFull(page, `${tag}-01-dashboard-full`);
  await open('#/admin/people', '02-people');
  await open('#/admin/people/org-0', '03-person-drawer', async () => {
    await page.waitForSelector('.drawer');
    await page.waitForTimeout(200);
  });
  await open('#/admin/people/new', '04-add-person-1', async () => {
    await page.waitForSelector('.modal');
  });
  if (en) {
    // the wizard, step by step
    const fillName = async () => {
      await page.getByLabel('Name shown').fill('Zoe Tester');
    };
    await fillName();
    await click(page, 'button', 'Next');
    // The form opens on the platform of the first source, so GitHub is chosen.
    await pick(page, 'Platform', 'GitHub');
    // Not “zoe-test”: the seeded changes already give that account to somebody, and an account has one owner.
    await page.getByLabel('User name', { exact: true }).fill('zoe-walk');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.waitForTimeout(300);
    await shot(page, `${tag}-05-add-person-2`);
    await audit(page, `${tag} add-person-2`, w);
    await click(page, 'button', 'Next');
    await shot(page, `${tag}-06-add-person-3`);
    await audit(page, `${tag} add-person-3`, w);
    await click(page, 'button', 'Next');
    await shot(page, `${tag}-07-add-person-4`);
    await audit(page, `${tag} add-person-4`, w);
    await page.keyboard.press('Escape');
  }
  await open('#/admin/data', '08-data');
  if (en) {
    await page.getByRole('button', { name: 'Add a source' }).first().click();
    await page.waitForSelector('.modal');
    await shot(page, `${tag}-09-source-modal`);
    await audit(page, `${tag} source-modal`, w);
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'See the list' })
      .first()
      .click()
      .catch(() => {});
    await page.waitForTimeout(150);
    await shot(page, `${tag}-10-repos-modal`);
    await audit(page, `${tag} repos-modal`, w);
    await page.keyboard.press('Escape');
  }
  await open('#/admin/years', '11-years');
  await open('#/admin/settings', '11-settings');
  await open('#/admin/studio', '12-studio');
  await open('#/admin/studio/new', '13-badge-editor', async () => {
    await page.waitForSelector('.modal');
    await page.waitForTimeout(500);
  });
  await page.keyboard.press('Escape');
  await open('#/admin/studio/new-archetype', '14-archetype-editor', async () => {
    await page.waitForSelector('.modal');
    await page.waitForTimeout(500);
  });
  await page.keyboard.press('Escape');
  await page.goto(`${base}/#/admin/studio`);
  await settle(page);
  if (en) {
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Import rules' }).click();
    await page.waitForSelector('.modal');
    await shot(page, `${tag}-15-import`);
    await audit(page, `${tag} import`, w);
    await page.keyboard.press('Escape');
  }
  await open('#/admin/signin', '16-signin');
  await open('#/admin/signin/new', '17-provider-wizard-1', async () => {
    await page.waitForSelector('.modal');
  });
  if (en) {
    await click(page, 'button', 'Next');
    await shot(page, `${tag}-18-provider-wizard-2`);
    await audit(page, `${tag} provider-wizard-2`, w);
    await click(page, 'button', 'Next');
    await shot(page, `${tag}-19-provider-wizard-3`);
    await audit(page, `${tag} provider-wizard-3`, w);
  }
  await page.keyboard.press('Escape');
  await open('#/admin/sync', '20-sync');
  if (real) {
    await open('#/admin/changes', '21-changes');
    if (en) {
      await page
        .getByRole('button', { name: /Open a pull request|Discard all/ })
        .first()
        .click()
        .catch(() => {});
      await page.waitForTimeout(200);
      await shot(page, `${tag}-22-confirm`);
      await audit(page, `${tag} confirm`, w);
      await page.keyboard.press('Escape');
    }
  } else {
    // The demo behaves as if it saved: the same address holds the history, and the seeded changes are already in it.
    await open('#/admin/changes', '21-history', async () => {
      await page.locator('.changes li').nth(1).waitFor();
    });
    await page.getByRole('button', { name: 'Restore' }).first().click();
    await page.waitForSelector('[role=alertdialog]');
    await page.waitForTimeout(200);
    await shot(page, `${tag}-22-restore`);
    await audit(page, `${tag} restore`, w);
    await page.keyboard.press('Escape');
  }
  // the menu of the narrow screens
  if (w < 900 && en) {
    await page.locator('.bnav button.bnav-link').click();
    await page.waitForSelector('.drawer');
    await shot(page, `${tag}-23-more-menu`);
    await audit(page, `${tag} more-menu`, w);
    await page.keyboard.press('Escape');
  }
  // The person side shares the top bar: its controls keep their names on the narrowest screen too.
  if (!real && w === 360)
    for (const hash of ['#/home', '#/journey', '#/wrapped']) {
      await page.goto(`${base}/${hash}`);
      await page.waitForTimeout(1500);
      for (const m of await nameless(page)) bad(`${tag} ${hash}`, m);
    }
  const errs = s.errors.filter(
    (e) => !/Refused to connect|auth\.example\.org|gitlab\.example\.com|status of 404/.test(e),
  );
  for (const e of errs) bad(tag, e);
  await s.ctx.close();
  ok(`${tag}`);
}
