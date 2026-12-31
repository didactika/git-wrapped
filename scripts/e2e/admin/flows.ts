/** The behaviour: use every control, do it and undo it. Runs at one width and one scheme. */
import type { Browser } from '../../utils/playwright.types.ts';
import { bad, ok, REAL } from './config.ts';
import { accessFlows } from './flows-access.ts';
import { contentSteps } from './flows-content.ts';
import { peopleSteps } from './flows-people.ts';
import { publishSteps } from './flows-publish.ts';
import { mockGithub, type GithubState } from './github.ts';
import { go } from './page.ts';
import { adminSession, session } from './session.ts';

export async function flows(browser: Browser, w = 1440): Promise<void> {
  console.log(`flows at ${w}px`);
  await accessFlows(browser, w);
  // ---- real instance, flows
  try {
    const api: GithubState = {};
    const s = await session(browser, { w, seed: adminSession() });
    const { page } = s;
    await mockGithub(page, api);
    await go(page, REAL, '#/admin');
    await page.waitForSelector('.adm');
    const text = async () => await page.locator('.adm-main').innerText();
    if (!(await text()).includes('Hi, Ana')) bad('panel', 'does not greet');
    await peopleSteps(page, api);
    await contentSteps(page, api);
    await publishSteps(page, api);
    const errs = s.errors.filter(
      (e) => !/Refused to connect|auth\.example\.org|gitlab\.example\.com|git\.corp\.test|status of 404/.test(e),
    );
    for (const e of errs) bad('flows', e);
    await s.ctx.close();
  } catch (e) {
    bad(
      'flows',
      String((e as Error).message)
        .replace(/\s+/g, ' ')
        .slice(0, 300),
    );
  }
  // ---- invalid change and unreadable file
  try {
    const api = { noConfig: true };
    const s = await session(browser, {
      w,
      seed: {
        ...adminSession(),
        'gw:draft': JSON.stringify([{ k: 'set', file: 'config', key: 'visibility', value: 'maybe' }]),
      },
    });
    await mockGithub(s.page, api);
    await go(s.page, REAL, '#/admin/changes');
    await s.page.waitForSelector('.bad-line');
    if (!(await s.page.getByRole('button', { name: 'Download' }).isDisabled()))
      bad('validation', 'lets an invalid file be downloaded');
    if (!/must be one of/.test(await s.page.locator('.changes, .adm').first().innerText()))
      bad('validation', 'the schema message is not in the language of the administration');
    if (!(await s.page.locator('.source-note', { hasText: 'does not exist yet' }).count()))
      bad('validation', 'does not warn that the file does not exist');
    else ok('validation with the core schema');
    await s.ctx.close();
  } catch (e) {
    bad(
      'validation',
      String((e as Error).message)
        .replace(/\s+/g, ' ')
        .slice(0, 300),
    );
  }
}
