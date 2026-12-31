/** On a real instance: the dashboard, the people page, the wizard and the focus of a dialog. */
import type { Page } from '../../utils/playwright.types.ts';
import { bad, ok, REAL } from './config.ts';
import type { GithubState } from './github.ts';
import { click, focusInDialog, settle, shot } from './page.ts';

export async function peopleSteps(page: Page, api: GithubState): Promise<void> {
    const text = async () => await page.locator('.adm-main').innerText();

    // dashboard
    await page.waitForTimeout(800);
    if (!(await text()).includes('Next:')) bad('panel', 'does not show the next synchronisation');
    await page.getByRole('button', { name: '2026' }).click();
    await page.waitForTimeout(200);
    await page.getByRole('switch', { name: 'Show ranking' }).check({ force: true });
    if (!(await page.locator('text=Most commits').count())) bad('panel', 'the ranking does not appear');
    await page.getByRole('switch', { name: 'Show ranking' }).uncheck({ force: true });
    ok('panel');
    // people: filters, selection, merge, exclude, undo
    await click(page, 'link', 'People');
    await page.waitForSelector('.dtable');
    const rowsN = async () => page.locator('.dtable tbody tr').count();
    const total = await rowsN();
    await page.getByLabel('Search a person').fill('lu');
    await page.waitForTimeout(200);
    if ((await rowsN()) !== 1) bad('people', `the search leaves ${await rowsN()} rows`);
    await page.getByLabel('Search a person').fill('');
    await page.locator('#ppl-filters button.filter-btn', { hasText: 'Status' }).click();
    await page.getByRole('checkbox', { name: /^Inactive/ }).check();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Clear all filters' }).first().click();
    if ((await rowsN()) !== total) bad('people', 'clearing the filters does not bring back all rows');
    await page
      .getByRole('button', { name: 'Select Ana (demo)' })
      .first()
      .check({ force: true })
      .catch(async () => {
        await page.getByLabel('Select Ana (demo)').check({ force: true });
      });
    await page.getByLabel('Select Luis (demo)').check({ force: true });
    if (!(await page.locator('.bulk').count())) bad('people', 'the action bar does not appear');
    await page.getByRole('button', { name: 'Merge people' }).last().click();
    await page.waitForSelector('.modal');
    await page.getByRole('button', { name: 'Merge', exact: true }).click();
    await page.waitForTimeout(300);
    if (!(await page.locator('.pending-pill.has-changes').count()))
      bad('people', 'the merge creates no pending change');
    else ok('merge');
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(200);
    if (await page.locator('.pending-pill.has-changes').count()) bad('people', 'undo with Ctrl+Z does not work');
    else ok('undo with the keyboard');
    await page.keyboard.press('Control+y');
    await page.waitForTimeout(200);
    if (!(await page.locator('.pending-pill.has-changes').count())) bad('people', 'redo does not work');
    await page.getByRole('button', { name: 'Undo' }).first().click();
    // exclude from a row menu with a confirmation
    await page.getByRole('button', { name: 'Leave Jun (demo) out' }).click();
    await page.waitForSelector('[role=alertdialog]');
    await page.getByRole('button', { name: 'Leave out of the Wrapped' }).last().click();
    await page.waitForTimeout(300);
    if (!(await page.locator('text=Will be left out').count())) bad('people', 'does not mark the excluded person');
    else ok('exclude');
    await page
      .getByRole('button', { name: 'Undo' })
      .last()
      .click()
      .catch(() => {});
    // drawer: rename and add an account
    await page.goto(`${REAL}/#/admin/people/org-0`);
    await settle(page);
    await page.waitForSelector('.drawer');
    await page.getByLabel('Name shown').fill('Ana Pérez');
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await page.getByLabel('User name', { exact: true }).fill('ana-work');
    await page.getByRole('button', { name: 'Add to the changes' }).click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    if (!/#\/admin\/people$/.test(await page.evaluate(() => location.hash)))
      bad('people', 'Escape does not close the panel');
    // wizard with validation
    await page.goto(`${REAL}/#/admin/people/new`);
    await settle(page);
    await page.waitForSelector('.modal');
    if (!(await page.getByRole('button', { name: 'Next', exact: true }).isDisabled()))
      bad('wizard', 'lets one go on without a name');
    await page.getByLabel('Name shown').fill('Zoe Tester');
    await click(page, 'button', 'Next');
    await page.getByLabel('User name', { exact: true }).fill('bad name!');
    if (!(await page.locator('.form-error').count())) bad('wizard', 'does not validate the username');
    await page.getByLabel('User name', { exact: true }).fill('ana');
    await page.waitForTimeout(100);
    if (!(await page.locator('text=already belongs to').count()))
      bad('wizard', 'does not detect an account that already belongs to someone');
    await page.getByLabel('User name', { exact: true }).fill('missing-user');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.waitForSelector('text=Not found on GitHub');
    await page.getByLabel('User name', { exact: true }).fill('zoe-test');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.waitForSelector('text=Exists on GitHub');
    await click(page, 'button', 'Next');
    await click(page, 'button', 'Next');
    await click(page, 'button', 'Add to the changes');
    await page.waitForTimeout(300);
    if (await page.locator('.modal').count()) bad('wizard', 'does not close after adding');
    else ok('person wizard');
    // focus trap and restore
    await page.goto(`${REAL}/#/admin/people`);
    await settle(page);
    // The focus is in the dialog as soon as it is in the page: a key pressed right after opening it must not reach what is behind.
    await page.evaluate(() => {
      window.__late = null;
      new MutationObserver((_, o) => {
        const d = document.querySelector<HTMLElement>('.modal')!;
        if (d) {
          o.disconnect();
          window.__late = !d.contains(document.activeElement);
        }
      }).observe(document.body, { childList: true, subtree: true });
    });
    await page.getByRole('link', { name: 'Add a person' }).first().focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('.modal');
    if ((await page.evaluate(() => window.__late)) !== false)
      bad('focus', 'the modal appears before getting the focus');
    await focusInDialog(page);
    const inside = async () => page.evaluate(() => !!document.activeElement?.closest('.modal'));
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      if (!(await inside())) {
        bad('focus', 'focus leaves the modal with Tab');
        break;
      }
    }
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Shift+Tab');
      if (!(await inside())) {
        bad('focus', 'focus leaves the modal with Shift+Tab');
        break;
      }
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    ok('focus trapped in the modal');
}
