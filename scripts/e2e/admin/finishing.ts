/**
 * The finishing details: a dialog over the bars of the site, one centre line, steady columns, merging without losing
 * anything, the organisations of a person and focus rings.
 */
import type { Browser, Route } from '../../utils/playwright.types.ts';
import { oneLine, steadyColumns } from './columns.ts';
import { bad, DEMO, ok, REAL, WIDTHS } from './config.ts';
import { mockGithub } from './github.ts';
import { go, shot } from './page.ts';
import { adminSession, session } from './session.ts';

export async function finishing(browser: Browser): Promise<void> {
  // with motion, as most people have it, a dialog of a phone still lies over the bars of the site
  {
    const s = await session(browser, { w: 360, motion: true });
    const { page } = s;
    await page.goto(`${DEMO}/#/demo/admin`);
    await page.waitForSelector('.adm');
    await page.goto(`${DEMO}/#/admin/studio/new`);
    await page.getByRole('button', { name: /^Night owl/ }).click();
    await page.waitForTimeout(600);
    for (const name of ['Close', 'Create badge']) {
      const under = await page
        .locator('.modal')
        .getByRole('button', { name, exact: true })
        .evaluate((el) => {
          const b = el.getBoundingClientRect();
          const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return el.contains(top) ? null : top?.closest('nav, header, div')?.className;
        });
      if (under !== null) bad('dialog', `“${name}” is under ${under}`);
      else ok(`dialog: “${name}” can be pressed on a phone`);
    }
    await s.ctx.close();
  }

  // one centre line, at every width
  for (const w of WIDTHS) {
    const s = await session(browser, { w, seed: adminSession() });
    await mockGithub(s.page, {});
    await go(s.page, REAL, '#/admin/people');
    await s.page.waitForSelector('.dtable');
    await oneLine(s.page, w);
    await s.ctx.close();
  }

  await steadyColumns(browser);

  // merging from the dialog keeps the “id”, the tenant, the subject and the whole address
  {
    const state = {
      config: [
        'title: Acme Wrapped',
        'sources:',
        '  - { type: github, org: acme }',
        'people:',
        '  - { id: org-0, name: Ana (demo), accounts: [{ platform: github, login: ana, id: "111" }] }',
        '  - { id: org-1, name: Eva Azure, accounts: [{ platform: azure-devops, login: eva@contoso.com, tenant: 11111111-2222-3333-4444-555555555555, subject: 66666666-7777-8888-9999-000000000000 }] }',
        'admins: [ana]',
        '',
      ].join('\n'),
    };
    const s = await session(browser, { w: 1440, seed: adminSession() });
    const { page } = s;
    await mockGithub(page, state);
    await page.route('**/data/index.json', async (route) => {
      const res = await route.fetch();
      const rows = await res.json();
      const set = (id: string, v: unknown) => {
        Object.assign(
          rows.find((r: { id: string }) => r.id === id),
          v,
        );
      };
      // what the site publishes: no “id”, no tenant, and only the part before the at sign
      set('org-0', { accounts: [{ platform: 'github', login: 'ana', uid: '111' }] });
      set('org-1', { name: 'Eva Azure', accounts: [{ platform: 'azure-devops', login: 'eva' }] });
      await route.fulfill({ response: res, json: rows });
    });
    let written = '';
    page.on('request', (r) => {
      if (r.method() === 'PUT' && /wrapped\.yml/.test(r.url()))
        written = Buffer.from(JSON.parse(r.postData()!).content, 'base64').toString();
    });
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    await page.getByRole('button', { name: 'Merge Ana (demo) with another person' }).click();
    await page.waitForSelector('.modal');
    await page.locator('.modal .select-field').nth(1).locator('button.select-btn').click();
    await page.getByRole('option', { name: /Eva Azure/ }).click();
    await page.locator('.modal .btn-primary').last().click();
    await page.waitForSelector('.modal', { state: 'detached' });
    // a second change of the same person must not undo what the first one kept
    await page.locator('.dtable a.person-cell', { hasText: 'Ana (demo)' }).click();
    await page.waitForSelector('.drawer');
    await page.getByLabel('Name shown').fill('Ana Merged');
    await page.getByLabel('Name shown').press('Tab');
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await go(page, REAL, '#/admin/changes');
    await page.waitForSelector('.diff');
    await shot(page, 'flow-merge-changes');
    await page.getByRole('button', { name: 'Open a pull request' }).click();
    await page.waitForSelector('[role=alertdialog]');
    await page.getByRole('button', { name: 'Open a pull request' }).last().click();
    await page.waitForSelector('text=Pull request opened', { timeout: 10000 }).catch(() => {});
    const lost = [
      'id: "111"',
      'eva@contoso.com',
      'tenant: 11111111-2222-3333-4444-555555555555',
      'subject: 66666666-7777-8888-9999-000000000000',
      'Ana Merged',
    ].filter((x) => !written.includes(x));
    if (lost.length || /id: org-1/.test(written)) bad('merge', `lost ${lost.join(', ')} :: ${written}`);
    else ok('merge: keeps id, tenant, subject and the whole address');
    await s.ctx.close();
  }

  // focus rings: none after the pointer, there with the keyboard
  {
    const s = await session(browser, { w: 1440, seed: adminSession() });
    const { page } = s;
    await mockGithub(page, {});
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    const ring = () => page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
    const by = async (what: string, open: () => Promise<unknown>) => {
      await open();
      await page.waitForTimeout(350);
      const r = await ring();
      if (r !== 'none') bad('focus', `${what}: ring ${r}`);
      else ok(`focus: ${what}, no ring`);
    };
    await page.getByLabel('Search a person').first().click();
    await page.keyboard.type('a');
    await page.keyboard.press('Backspace');
    await by('panel opened with the pointer', () => page.locator('.dtable a.person-cell').first().click());
    await page.locator('.overlay-close').click();
    await by('merge opened with the pointer', () => page.getByRole('button', { name: 'Merge people' }).click());
    await page.keyboard.press('Tab');
    if ((await ring()) === 'none') bad('focus', 'no ring in the dialog with the keyboard');
    else ok('focus: with the keyboard, ring');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await page.locator('.dtable a.person-cell').first().focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    if ((await ring()) === 'none') bad('focus', 'panel opened with the keyboard without ring');
    else ok('focus: panel by keyboard, ring');
    await page.keyboard.press('Escape');
    await go(page, REAL, '#/admin/studio');
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Import rules' }).click();
    await page.waitForSelector('.modal');
    await page.waitForTimeout(350);
    const file = await page.evaluate(
      () => getComputedStyle(document.querySelector<HTMLElement>('.modal .file-btn')!).outlineStyle,
    );
    if (file !== 'none') bad('focus', `import opened with the pointer: ring ${file}`);
    else ok('focus: import opened with the pointer, no ring');
    await page.keyboard.press('Escape');
    await go(page, REAL, '#/admin');
    await page.waitForSelector('.team-person');
    const face = page.locator('.team-person').first();
    const name = await face.getAttribute('aria-label');
    await face.click();
    await page.waitForSelector('.drawer');
    if (!(await page.locator('.drawer h2').innerText()).includes(name!))
      bad('panel', 'the face of the team does not open its panel');
    else ok('panel: the team opens the panel of each person');
    await s.ctx.close();
  }

  // the quiet badge can be told apart from its card in the dark
  {
    const s = await session(browser, { w: 1440, scheme: 'dark', seed: adminSession() });
    const { page } = s;
    await mockGithub(page, {});
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    const bg = await page
      .locator('.dtable .badge-secondary', { hasText: 'Inactive' })
      .first()
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    if (/rgba\(.*, 0\)$|transparent|rgb\(52, 58, 64\)/.test(bg))
      bad('dark', `the Inactive badge has no background: ${bg}`);
    else ok('dark: the Inactive badge has a background');
    await s.ctx.close();
  }

  // the organisations of “update my data” are added one by one
  for (const w of [1440, 360]) {
    const s = await session(browser, { w, seed: adminSession() });
    const { page } = s;
    await mockGithub(page, {});
    const sent: string[] = [];
    // GitHub answers enough for the whole update: who is signed in, and organisations with no repositories.
    const answer = (route: Route, body: unknown) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
        body: JSON.stringify(body),
      });
    await page.route('https://api.github.com/graphql', (route) =>
      answer(route, { data: { viewer: { login: 'ana', id: 'U_ana', name: 'Ana (demo)' } } }),
    );
    await page.route('https://api.github.com/orgs/**', (route) => answer(route, []));
    page.on('request', (r) => {
      if (r.url().startsWith('https://api.github.com/')) sent.push(`${r.url()} ${r.postData() || ''}`);
    });
    await go(page, REAL, '#/home');
    await page.locator('#update summary').click();
    const field = page.getByLabel('Organizations', { exact: true });
    await field.fill('acme');
    await field.press('Enter');
    await field.fill('globex,initech');
    await field.press('Enter');
    await field.press('Backspace');
    await field.fill('not_valid!');
    await field.press('Enter');
    if (!(await page.locator('#update .form-error').count())) bad('organizations', 'an invalid name is not explained');
    await field.fill('pending-org');
    await page.waitForTimeout(100);
    const chips = await page.locator('#update [data-region=tokens] .badge code').allInnerTexts();
    if (chips.join() !== 'acme,globex') bad('organizations', `chips: ${chips}`);
    else ok(`organizations: Enter, paste and delete at ${w}px`);
    await shot(page, `flow-${w}-update-orgs`);
    await page.locator('#update .update-actions .btn').first().click();
    for (let i = 0; i < 40 && !['acme', 'globex', 'pending-org'].every((o) => sent.join(' ').includes(o)); i++)
      await page.waitForTimeout(500);
    await shot(page, `flow-${w}-update-run`);
    const asked = sent.join(' ');
    if (!['acme', 'globex', 'pending-org'].every((o) => asked.includes(o)))
      bad('organizations', `not all are requested: ${asked.slice(0, 600)}`);
    else ok('organizations: also the one left typed');
    await page
      .locator('#update .alert-success')
      .waitFor({ timeout: 15000 })
      .then(
        () => ok(`update my data finishes at ${w}px`),
        () => bad('organizations', 'the update does not finish'),
      );
    await s.ctx.close();
  }
}
