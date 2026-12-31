/** On a real instance: the data sources, the settings, the studio of badges and the import. */
import type { Page } from '../../utils/playwright.types.ts';
import { bad, ok, REAL } from './config.ts';
import type { GithubState } from './github.ts';
import { click, closeEditor, go, ruleName, section, settle, shot } from './page.ts';

export async function contentSteps(page: Page, api: GithubState): Promise<void> {
    // data
    await click(page, 'link', 'Data selection');
    await page.waitForSelector('.split-layout');
    await page.getByRole('radio', { name: /Custom/ }).check({ force: true });
    await page.waitForTimeout(150);
    if (!(await page.locator('text=Starts on').count())) bad('data', 'the fields of the custom period do not appear');
    await page.getByLabel('Months back').fill('99');
    if (!(await page.locator('text=Enter a number between 1 and 60').count()))
      bad('data', 'does not validate the months');
    await page.getByLabel('Months back').fill('6');
    await page.getByRole('button', { name: 'Edit acme' }).click();
    await page.waitForSelector('.modal');
    await page.getByLabel('Exclude (patterns)').fill('legacy_*, *-fork,');
    await page.getByRole('button', { name: 'Save source' }).click();
    await page.waitForTimeout(200);
    await page.getByRole('radio', { name: /Everything the token can read/ }).check({ force: true });
    await page.getByLabel('Publish private data without encryption').check({ force: true }); // without it the core refuses “visibility: all” on a site that is not encrypted
    ok('datos');
    // settings and screens
    await click(page, 'link', 'Settings and screens');
    await page.waitForSelector('.screens, .skeleton');
    await page.getByLabel('Site name').fill('Acme Wrapped 2026');
    // studio: from a template, from scratch with an image of one's own, edit, duplicate, delete, and all of it after a reload
    await click(page, 'link', 'Badges and archetypes');
    await page.waitForSelector('.gallery');
    const card = (name: string) => page.locator('.rule').filter({ has: page.getByText(name, { exact: true }) });
    const open = async () => {
      await page.getByRole('link', { name: 'New badge' }).click();
      await page.waitForSelector('.modal');
    };
    await open();
    await page.getByRole('button', { name: /^Night owl/ }).click();
    if (!(await page.locator('.preview-count').count())) bad('studio', 'there is no preview');
    await closeEditor(page, 'Create badge');
    if ((await card('Night owl').count()) !== 1) bad('studio', 'the badge of a template is not in the gallery');
    await open();
    await page.getByRole('button', { name: /^Start from scratch/ }).click();
    // drawn here: a small picture, with no file to keep in the repository
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      g!.fillStyle = '#7048e8';
      g!.fillRect(0, 0, 64, 64);
      g!.fillStyle = '#ffd43b';
      g!.fillRect(16, 16, 32, 32);
      return c.toDataURL('image/png').split(',')[1];
    });
    await page
      .locator('input[type=file][aria-label="Your own image"]')
      .setInputFiles({ name: 'own.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.getByRole('button', { name: 'Use this image' }).click();
    await section(page, 'Condition');
    if (!(await page.locator('.cond-row').count())) await page.getByRole('button', { name: 'Add a measure' }).click();
    await page.getByRole('button', { name: 'Add a measure' }).click();
    if ((await page.locator('.cond-row').count()) !== 2) bad('studio', 'does not add a condition');
    await page.getByRole('button', { name: 'Remove this condition' }).last().click();
    await (await ruleName(page, 'EN')).fill('Weekend warrior');
    await closeEditor(page, 'Create badge');
    if ((await card('Weekend warrior').count()) !== 1)
      bad('studio', 'the badge made from scratch is not in the gallery');
    if (!(await card('Weekend warrior').locator('img, image').count())) bad('studio', 'its own image is not shown');
    await page.getByRole('link', { name: 'Edit Weekend warrior' }).first().click();
    await page.waitForSelector('.modal');
    await (await ruleName(page, 'EN')).fill('Weekend champion');
    await closeEditor(page, 'Save');
    if ((await card('Weekend champion').count()) !== 1 || (await card('Weekend warrior').count()))
      bad('studio', 'the new name is not saved');
    await page.getByRole('link', { name: 'Duplicate Weekend champion' }).click();
    await page.waitForSelector('.modal');
    await closeEditor(page, 'Create badge');
    if ((await card('Weekend champion (copy)').count()) !== 1) bad('studio', 'does not duplicate');
    await page.getByRole('button', { name: 'Delete Weekend champion', exact: true }).click();
    await page.getByRole('button', { name: 'Delete rule' }).click();
    await card('Weekend champion')
      .waitFor({ state: 'detached' })
      .catch(() => bad('studio', 'does not remove the badge'));
    await page.reload();
    await page.waitForSelector('.gallery');
    await card('Night owl')
      .waitFor({ timeout: 10000 })
      .catch(() => bad('studio', 'the badge of the template is lost on reload'));
    if ((await card('Weekend champion (copy)').count()) !== 1 || (await card('Weekend champion').count()))
      bad('studio', 'the gallery is not the same after a reload');
    if (!(await card('Weekend champion (copy)').locator('img, image').count()))
      bad('studio', 'the image is lost on reload');
    // import
    await page.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Import rules' }).click();
    await page
      .locator('#imp-text')
      .fill(
        'badges:\n  - { id: owl, icon: moon, rarity: 1, name: { en: Owl }, when: { metric: nightPct, gte: 40 } }\n  - { id: Bad Id, icon: moon, when: { metric: nightPct, gte: 1 } }\n',
      );
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Import 1 rule' }).click();
    await page.waitForTimeout(300);
    if (!(await page.locator('.rule', { hasText: 'Owl' }).count())) bad('studio', 'does not import');
    else ok('studio: template, from scratch with an image, edit, duplicate, delete, reload and import');
}
