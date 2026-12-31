/** The people page, its panel and the fields that hold lists: states, links to profiles, keyboard and paste. */
import type { Browser } from '../../utils/playwright.types.ts';
import { bad, ok, REAL } from './config.ts';
import { mockGithub, type GithubState } from './github.ts';
import { focusInDialog, go, shot } from './page.ts';
import { adminSession, session } from './session.ts';

export async function peopleFlows(browser: Browser, w: number): Promise<void> {
  const api: GithubState = {};
  const s = await session(browser, { w, seed: adminSession() });
  const { page, ctx } = s;
  await mockGithub(page, api);
  await ctx.route(/^https:\/\/(github\.com|gitlab\.example\.com)\//, (r) =>
    r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>profile</title>' }),
  );
  await page.route('**/data/index.json', async (route) => {
    const res = await route.fetch();
    const rows = await res.json();
    rows[0] = {
      ...rows[0],
      accounts: [
        ...rows[0].accounts,
        { platform: 'gitlab', host: 'gitlab.example.com', login: 'ana.dev' },
        { platform: 'git', login: 'ana' },
      ],
    };
    await route.fulfill({ response: res, json: rows });
  });
  await go(page, REAL, '#/admin/people');
  await page.waitForSelector('.dtable');
  const drawers = () => page.locator('.drawer').count();
  const focused = () =>
    page.evaluate(() =>
      (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '').trim(),
    );
  const draft = () => page.evaluate(() => sessionStorage.getItem('gw:draft') || '[]');
  /** Whether the change gets stored: it is written a moment after what caused it, so it is waited for. */
  const drafted = async (text: string) => {
    for (const end = Date.now() + 5000; !(await draft()).includes(text); await page.waitForTimeout(100))
      if (Date.now() > end) return false;
    return true;
  };

  // states: a word, an icon and the rule, by keyboard
  const words = await page.locator('.dtable .status-why .badge').allInnerTexts();
  if (!words.length || words.some((x) => !['Active', 'Inactive', 'Few commits'].includes(x.trim())))
    bad('states', `words ${[...new Set(words)]}`);
  if ((await page.locator('.dtable .status-why .badge .icon').count()) < words.length)
    bad('states', 'the icon is missing');
  const why = page.locator('.dtable .status-why').first();
  await why.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const pop = page.locator('.popover:popover-open');
  if (!(await pop.count()) || !/Last commit/.test(await pop.innerText()))
    bad('states', 'the rule does not open with the keyboard');
  else ok('state: the rule opens with the keyboard');
  await shot(page, `flow-${w}-status-rule`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  if (await pop.count()) bad('states', 'Escape does not close the rule');
  await why.click();
  await page.mouse.click(5, 300);
  if (await pop.count()) bad('states', 'a click outside does not close the rule');

  // profiles
  const link = (name: string) =>
    page.locator('.dtable .acct-list:not(.acct-under) a[data-region="profile"]', { hasText: name }).first();
  const gl = link('gitlab.example.com/ana.dev');
  if ((await gl.getAttribute('href')) !== 'https://gitlab.example.com/ana.dev')
    bad('profiles', `own GitLab: ${await gl.getAttribute('href')}`);
  if ((await gl.getAttribute('target')) !== '_blank' || (await gl.getAttribute('rel')) !== 'noopener noreferrer')
    bad('profiles', 'no safe new tab');
  if (!/profile on GitLab, opens in a new tab/.test((await gl.getAttribute('aria-label'))!))
    bad('profiles', 'accessible name');
  if (
    (await page.locator('.dtable .acct-list:not(.acct-under) a[data-region="profile"]', { hasText: /^ana$/ }).count()) >
    1
  )
    bad('profiles', 'the git account is a link');
  if (!(await page.locator('.dtable .acct-list:not(.acct-under) .account-plain').count()))
    bad('profiles', 'the git account does not show as text');
  const [tab] = await Promise.all([ctx.waitForEvent('page'), gl.click()]);
  await tab.waitForLoadState();
  if (tab.url() !== 'https://gitlab.example.com/ana.dev') bad('profiles', `the tab opens ${tab.url()}`);
  else ok('profile: opens in another tab');
  await tab.close();
  if ((await drawers()) || (await page.locator('.dtable tbody input:checked').count()))
    bad('profiles', 'clicking the link opens the panel or selects the row');
  await gl.hover();
  await shot(page, `flow-${w}-profile-hover`);
  await gl.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await shot(page, `flow-${w}-profile-focus`);

  // the panel by keyboard
  const person = page.locator('.dtable a.person-cell').first();
  await person.focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.drawer');
  await focusInDialog(page);
  if ((await focused()) !== 'Close') bad('panel', `focus starts on “${await focused()}”`);
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    if (!(await page.evaluate(() => !!document.activeElement?.closest('.drawer')))) {
      bad('panel', 'focus leaves the panel');
      break;
    }
  }
  const before = await page.locator('.drawer h2').innerText();
  const next = page.locator('.drawer .overlay-foot').getByRole('button', { name: 'Next' });
  await next.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  if ((await page.locator('.drawer h2').innerText()) === before) bad('panel', 'does not move to the next person');
  if (!(await page.evaluate(() => !!document.activeElement?.closest('.drawer'))))
    bad('panel', 'focus is lost when the person changes');
  const dwhy = page.locator('.drawer .status-why');
  await dwhy.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  if ((await drawers()) !== 1) bad('panel', 'Escape on the rule closes the panel');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  if (await drawers()) bad('panel', 'Escape does not close it');
  if (!(await page.evaluate(() => document.activeElement?.matches('a.person-cell'))))
    bad('panel', `focus does not return to the row (${await focused()})`);
  else ok('panel: keyboard, previous and next, focus');
  await person.click();
  await page.waitForSelector('.drawer');
  await page.mouse.click(10, 200);
  await page.waitForTimeout(250);
  if (await drawers()) bad('panel', 'the backdrop does not close it');
  await person.click();
  await page.waitForSelector('.drawer');
  await page.locator('.drawer .overlay-close').click();
  await page.waitForTimeout(250);
  if (await drawers()) bad('panel', 'the cross does not close it');

  // a list field: Enter, Backspace, paste, refused values and text still written
  const paste = (text: string) =>
    page.evaluate((t) => {
      const d = new DataTransfer();
      d.setData('text', t);
      document.activeElement!.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }),
      );
    }, text);
  await go(page, REAL, '#/admin/data');
  await page.getByRole('button', { name: 'Add a source' }).first().click();
  await page.waitForSelector('.modal');
  const modal = page.locator('.modal');
  await modal.locator('.select-field button.select-btn').first().click();
  await page.getByRole('option', { name: 'GitLab', exact: true }).click();
  const groups = modal.getByLabel('Groups', { exact: true });
  const chips = async () =>
    modal
      .locator('.field', { has: page.getByLabel('Groups', { exact: true }) })
      .locator('.badge code')
      .allInnerTexts();
  const save = modal.getByRole('button', { name: 'Save source' });
  await groups.fill('tools');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  if (`${await chips()}` !== 'tools' || !(await modal.count())) bad('lists', `Enter: ${await chips()}`);
  await groups.fill('tools');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  if (`${await chips()}` !== 'tools') bad('lists', `repeated or empty: ${await chips()}`);
  await groups.focus();
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(100);
  if ((await chips()).length) bad('lists', 'Backspace does not remove the last one');
  await groups.focus();
  await paste('a b, c\nd a');
  await page.waitForTimeout(150);
  if (`${await chips()}` !== 'a,b,c,d') bad('lists', `paste: ${await chips()}`);
  await groups.fill('no!valid');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  if (
    !(await modal.locator('.form-error', { hasText: 'no!valid' }).count()) ||
    (await groups.inputValue()) !== 'no!valid'
  )
    bad('lists', 'an invalid value is not explained or is lost');
  await shot(page, `flow-${w}-list-error`);
  await modal.getByRole('button', { name: 'Remove b' }).click();
  await page.waitForTimeout(100);
  await groups.fill('pending-group');
  await page.waitForTimeout(150);
  await save.click();
  await page.waitForSelector('.modal', { state: 'detached' });
  if (!(await drafted('"groups":["a","c","d","pending-group"]')))
    bad('lists', `what was typed without Enter is lost: ${await draft()}`);
  else ok('lists: Enter, backspace, paste, errors and save');
  // the only value, still written: saving is possible
  await page.getByRole('button', { name: 'Add a source' }).first().click();
  await page.waitForSelector('.modal');
  await modal.locator('.select-field button.select-btn').first().click();
  await page.getByRole('option', { name: 'GitLab', exact: true }).click();
  await modal.getByLabel('Groups', { exact: true }).fill('only-group');
  await page.waitForTimeout(150);
  if (await save.isDisabled()) bad('lists', 'cannot save with pending text');
  else await save.click();
  if (!(await drafted('"groups":["only-group"]'))) bad('lists', 'the pending value does not reach the list');
  // closing the panel keeps what was written in the aliases
  await go(page, REAL, '#/admin/people/org-0');
  await page.waitForSelector('.drawer');
  await page.getByLabel('Other emails or names').fill('Ana Maria');
  await page.keyboard.press('Escape');
  if (!(await drafted('"aliases":["Ana Maria"]'))) bad('lists', `closing the panel loses the alias: ${await draft()}`);

  for (const e of s.errors.filter((x) => !/Refused to connect|auth\.example\.org|status of 404/.test(x)))
    bad('people', e);
  for (const c of await page.evaluate(() => window.__csp || [])) bad('people', `CSP: ${c}`);
  // the list fits its box and the filters stay on one row beside the sidebar
  await page.keyboard.press('Escape');
  for (const width of [1440, 1366, 1280, 1152, 1101, 1024, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    const fit = await page.evaluate(() => {
      const box = document.querySelector<HTMLElement>('.dtable .tablewrap')!;
      const tops = [...document.querySelectorAll<HTMLElement>('.adm-toolbar .search-box, .adm-toolbar .filter')]
        .filter((e) => e.getClientRects().length)
        .map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2));
      return {
        over: box.scrollWidth - box.clientWidth,
        rows: new Set(tops).size,
        at: [...document.querySelectorAll<HTMLElement>('.adm-toolbar, .adm-toolbar .search-box, .adm-toolbar .filter')]
          .map((e) => {
            const r = e.getBoundingClientRect();
            return `${Math.round(r.x)},${r.y},${r.width}x${r.height}`;
          })
          .join(' '),
      };
    });
    if (fit.over > 1) bad('list', `at ${width}px the table overflows by ${fit.over}px`);
    else ok(`list: the table fits at ${width}px`);
    if (fit.rows > 1) bad('list', `at ${width}px the filters take ${fit.rows} rows (${fit.at})`);
    else ok(`list: filters on one row at ${width}px`);
    await shot(page, `flow-${width}-list`);
  }
  await ctx.close();
}
