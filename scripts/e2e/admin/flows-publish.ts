/** On a real instance: sign-in providers, synchronisation and the pull request with the changes. */
import type { Page } from '../../utils/playwright.types.ts';
import { bad, ok, REAL } from './config.ts';
import type { GithubState } from './github.ts';
import { click, focusInDialog, go, settle, shot } from './page.ts';

export async function publishSteps(page: Page, api: GithubState): Promise<void> {
    // sign-in
    await click(page, 'link', 'Sign-in');
    await page.waitForSelector('.pcard');
    const names = async () => page.locator('.pcard-main b').allInnerTexts();
    const before = await names();
    await page.getByRole('button', { name: 'Move down' }).first().click();
    await page.waitForTimeout(200);
    const after = await names();
    if (before[0] !== after[1]) bad('sign-in', `does not reorder (${before} → ${after})`);
    await page.getByRole('link', { name: 'Add a provider' }).first().click();
    await page.waitForSelector('.modal');
    await page.getByRole('radio', { name: /^GitLab/ }).check({ force: true });
    await click(page, 'button', 'Next');
    await click(page, 'button', 'Next');
    await page.getByLabel('Server', { exact: true }).fill('git.corp.test');
    await page.getByLabel('Client ID').fill('abc123');
    await click(page, 'button', 'Check connection');
    await page.waitForTimeout(600);
    await click(page, 'button', 'Next');
    await click(page, 'button', 'Add to the changes');
    await page.waitForTimeout(300);
    if (!(await page.locator('.pcard', { hasText: 'git.corp.test' }).count()))
      bad('sign-in', 'the new provider does not appear');
    else ok('sign-in: wizard and order');
    await page.getByLabel('GitHub user or host/user').fill('bob');
    await page.getByRole('button', { name: 'Add', exact: true }).last().click();
    await page.getByRole('button', { name: 'Remove ana' }).click();
    await page.waitForSelector('[role=alertdialog]');
    if (!(await page.locator('text=It is you').count())) bad('sign-in', 'does not warn when removing yourself');
    await focusInDialog(page);
    await page.keyboard.press('Escape');
    await page.waitForSelector('[role=alertdialog]', { state: 'detached' });
    // sync
    await click(page, 'link', 'Sync');
    await page.waitForSelector('.runs');
    if ((await page.locator('.runs li').count()) !== 2) bad('sync', 'does not list the runs');
    if (!(await page.locator('text=It runs every week').count())) bad('sync', 'does not explain the schedule');
    await page.getByRole('button', { name: 'Sync now' }).first().click();
    await page.waitForSelector('[role=alertdialog]');
    await page.getByRole('button', { name: 'Sync now' }).last().click();
    await page.waitForSelector('.progress', { timeout: 8000 });
    ok('sync: starts and shows progress');
    await page.waitForTimeout(4500);
    api.runs![0].status = 'in_progress';
    await page.waitForTimeout(5500);
    api.runs![0].status = 'completed';
    api.runs![0].conclusion = 'success';
    await page
      .waitForSelector('text=The site is published', { timeout: 12000 })
      .catch(() => bad('sync', 'does not detect that it finished'));
    // changes + pull request
    await click(page, 'link', /Pending changes|pending changes/);
    await page.waitForSelector('.diff');
    const diff = await page.locator('.diff').innerText();
    if (
      !/period|custom/.test(diff) ||
      !/luis|owl|zoe|git\.corp/.test(diff + (await page.locator('.changes').innerText()))
    )
      bad('changes', 'the diff does not show the changes');
    if (!(await page.locator('.diff-line.is-add').count())) bad('changes', 'the diff does not mark added lines');
    if ((await page.locator('.source-note', { hasText: 'Compared with config/wrapped.yml' }).count()) === 0)
      bad('changes', 'does not compare with the file of the repository');
    await page
      .getByRole('button', { name: /^wrapped\.yml$|^rules\.yml$/ })
      .first()
      .click()
      .catch(() => {});
    await page.getByRole('button', { name: 'Open a pull request' }).click();
    await page.waitForSelector('[role=alertdialog]');
    await page.getByRole('button', { name: 'Open a pull request' }).last().click();
    await page
      .waitForSelector('text=Pull request opened', { timeout: 10000 })
      .catch(() => bad('changes', 'the pull request does not open'));
    if (!api.calls!.some((c) => /^PUT .*wrapped\.yml/.test(c)) || api.calls!.some((c) => /merge/.test(c)))
      bad('changes', `unexpected calls:  ${api.calls!.filter((c) => /PUT|POST/.test(c)).join(' | ')}`);
    else ok('changes: diff, validation and pull request');
    await page.getByRole('button', { name: 'Empty the changes' }).click();
    await page.waitForTimeout(300);
    if (!(await page.locator('text=No pending changes').count())) bad('changes', 'does not empty the changes');
}
