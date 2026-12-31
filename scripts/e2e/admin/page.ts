/** Moving around the administration and using its controls. */
import path from 'node:path';
import type { Page, RoleOptions } from '../../utils/playwright.types.ts';
import { OUT } from './config.ts';

export async function settle(page: Page) {
  await page.waitForSelector('main#main', { timeout: 15000 });
  // Locators, not waitForFunction: that one compiles code in the page, which the CSP of the site rightly forbids.
  await page
    .locator('.skeleton[aria-busy="true"]')
    .first()
    .waitFor({ state: 'detached', timeout: 15000 })
    .catch(() => {});
  await page.waitForTimeout(250);
}
export const go = async (page: Page, base: string, hash: string) => {
  await page.goto(`${base}/${hash}`);
  await settle(page);
};
export const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
};
export const shotFull = async (page: Page, name: string) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
};
export const click = (page: Page, role: string, name: string | RegExp, o: RoleOptions = {}) =>
  page
    .getByRole(role, { name, ...(typeof name === 'string' ? { exact: true } : {}), ...o })
    .first()
    .click();
/** A dialog takes the focus one frame after it is painted: keys sent before that reach the page behind it. */
export const focusInDialog = (page: Page) =>
  page.waitForSelector(':is([role=dialog], [role=alertdialog]):focus-within', { timeout: 5000 });
export async function pick(page: Page, label: string, optionText: string) {
  const btn = page
    .locator('.select-field', { has: page.locator('.float-label', { hasText: label }) })
    .locator('button.select-btn')
    .first();
  await btn.click();
  await page.getByRole('option', { name: optionText, exact: false }).first().click();
}

/** The editor of badges and archetypes: one of its four sections. */
export const section = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
/** The name of a rule in one language, in the section of the texts. */
export async function ruleName(page: Page, lang: string) {
  await section(page, 'Texts');
  await page.getByRole('tab', { name: new RegExp(`^${lang}\\b`) }).click();
  return page.getByRole('textbox', { name: 'Name', exact: true });
}
/** A button of the editor that closes it. */
export async function closeEditor(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
  await page.locator('.modal').waitFor({ state: 'detached' });
}
