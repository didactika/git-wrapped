// Credentials in the administration, on each deployment, at 1440, 768 and 360 px in light and dark:
//   sh scripts/e2e/dk.sh scripts/e2e/credentials.ts
// Checks the state of each source, the steps of each deployment, the copy button, horizontal scroll and the console, and takes screenshots.
import { chromiumFromE2e } from '../utils/playwright.ts';
const chromium = chromiumFromE2e();
import fs from 'node:fs';
import type { Browser, Locator } from '../utils/playwright.types.ts';
import { problemList } from '../utils/report.ts';
import path from 'node:path';

const REAL = process.env.REAL_BASE || 'http://localhost:8081';
const OUT = process.env.OUT || 'dist-tmp/credentials';
fs.mkdirSync(OUT, { recursive: true });
const { problems, bad } = problemList('✗');

const CONFIG = [
  'title: Acme Wrapped',
  'sources:',
  '  - { type: github, org: acme }',
  '  - { type: gitlab, host: gitlab.example.com, groups: [tools] }',
  '  - { type: gitea, host: git.internal.engineering.example-company.test, owners: [platform-engineering] }',
  '  - { type: git-remote, url: "git@git.example.com:team/app.git", ssh_key_env: DEPLOY_KEY, known_hosts_env: DEPLOY_KNOWN_HOSTS }',
  'admins: [ana]',
  '',
].join('\n');
const status = (source: number, type: string, label: string, ...credentials: object[]) => ({
  source,
  type,
  label,
  credentials,
});
const one = (name: string, state: string, extra: object = {}) => ({ field: 'token_env', name, state, ...extra });
const REPORT = {
  at: '2026-12-28T10:00:00Z',
  sources: [
    status(0, 'github', 'acme', one('GITHUB_TOKEN', 'present')),
    status(1, 'gitlab', 'gitlab.example.com', one('GITLAB_TOKEN', 'expiring', { expires: '2027-01-03' })),
    status(2, 'gitea', 'git.internal.engineering.example-company.test', one('GITEA_TOKEN', 'rejected')),
    status(
      3,
      'git-remote',
      'app',
      { field: 'ssh_key_env', name: 'DEPLOY_KEY', state: 'missing' },
      { field: 'known_hosts_env', name: 'DEPLOY_KNOWN_HOSTS', state: 'present' },
    ),
  ],
};
/** What the first credential must offer to copy, per deployment. */
const EXPECT: Record<string, string> = {
  'github-actions': 'GITHUB_TOKEN: ${{ secrets.WRAPPED_GITHUB_TOKEN }}',
  'gitlab-ci': 'GITHUB_TOKEN',
  compose: "GITHUB_TOKEN=''",
  kubernetes: 'GITHUB_TOKEN',
  manual: 'export GITHUB_TOKEN=',
};

async function run(browser: Browser, deployment: string, w: number, scheme: string, locale: string) {
  const tag = `${deployment}-${w}-${scheme}-${locale.slice(0, 2)}`;
  const es = locale.startsWith('es');
  const ctx = await browser.newContext({
    viewport: { width: w, height: w < 500 ? 800 : 900 },
    colorScheme: scheme,
    locale,
    reducedMotion: 'reduce',
    hasTouch: w < 800,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') bad(tag, `console: ${m.text()}`);
  });
  page.on('pageerror', (e) => bad(tag, `pageerror: ${e.message}`));
  // without the service worker the routes below see every request
  await page.addInitScript(
    (s: string) => {
      delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker;
      sessionStorage.setItem('gw:session', s);
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
      );
    },
    JSON.stringify({
      provider: 'github',
      login: 'ana',
      name: 'Ana (demo)',
      token: 'ghs_faketoken',
      expiresAt: Date.now() + 8 * 3600e3,
      scope: '',
    }),
  );
  await page.route('**/data/config.json', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), deployment } });
  });
  await page.route('**/data/credentials.json', (route) => route.fulfill({ json: REPORT }));
  await page.route('https://api.github.com/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    const json = (body: unknown, code = 200) =>
      route.fulfill({
        status: code,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
        body: JSON.stringify(body),
      });
    return p.endsWith('/config/wrapped.yml')
      ? json({ content: Buffer.from(CONFIG).toString('base64'), sha: 'c', encoding: 'base64' })
      : json(p.endsWith('/runs') ? { total_count: 0, workflow_runs: [] } : {});
  });
  const check = async (name: string, target: Locator) => {
    await page.waitForTimeout(150);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 1) bad(`${tag} ${name}`, `horizontal scroll of ${wide} px`);
    const spill = await target.evaluate((root) =>
      [...root.querySelectorAll('.copy-line, .source, .modal-body, .snippets')]
        .filter((el) => el.scrollWidth > el.clientWidth + 2)
        .map((el) => `${el.className} ${el.scrollWidth}>${el.clientWidth}`),
    );
    for (const s of spill) bad(`${tag} ${name}`, `overflows ${s}`);
    for (const c of await page.evaluate(() => window.__csp)) bad(tag, `CSP: ${c}`);
    await target.screenshot({ path: path.join(OUT, `${tag}-${name}.png`) });
  };
  await page.goto(`${REAL}/#/admin/data`);
  const card = page.locator('.card', { has: page.locator('li.source details') }).first();
  await card.waitFor({ timeout: 15000 });
  await card.getByText(es ? 'Rechazada' : 'Rejected', { exact: true }).waitFor();
  await check('card', card);
  const words = es
    ? ['Cómo se cambia', 'Cómo se cambia', 'Cómo se corrige', 'Cómo se añade', 'Cómo se cambia']
    : ['How to change it', 'How to change it', 'How to fix it', 'How to add it', 'How to change it'];
  const got = await card.locator('summary').allTextContents();
  if (got.join('|') !== words.join('|')) bad(tag, `summaries: ${got.join(' | ')}`);
  await card.getByText(es ? 'Comprobado el' : 'Checked on').waitFor();
  await card.getByText(es ? 'Suele rechazarse' : 'It is usually rejected').waitFor();
  const summaries = card.locator('summary');
  await summaries.first().click();
  const first = card.locator('details[open] code').first();
  const codes = await card.locator('details[open] code').allTextContents();
  if (!codes.includes(EXPECT[deployment])) bad(tag, `does not offer “${EXPECT[deployment]}”: ${codes.join(' | ')}`);
  if (deployment === 'github-actions') {
    const href = await card.locator('details[open] a').first().getAttribute('href');
    if (href !== 'https://github.com/acme/wrapped/settings/secrets/actions/new') bad(tag, `link ${href}`);
  }
  await card.locator('details[open] .copy-line button').first().click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  if (copied !== (await first.textContent())) bad(tag, `copy gives “${copied}”`);
  // the deploy key, a value of several lines
  await summaries.nth(3).click();
  await check('card-open', card);
  const open = card.locator('details[open]').first();
  const numbers = await open
    .locator('ol.snippets')
    .evaluateAll((list) => list.map((l) => getComputedStyle(l).listStyleType));
  const wanted = (
    {
      'github-actions': ['decimal'],
      'gitlab-ci': [],
      compose: ['decimal', 'lower-alpha'],
      kubernetes: [],
      manual: [],
    } as Record<string, string[]>
  )[deployment]!;
  if (numbers.join() !== wanted.join()) bad(tag, `numbering: ${numbers.join()}`);
  const options = await open.locator('[data-option]').count();
  if (options !== (deployment === 'compose' ? 2 : 0)) bad(tag, `${options} options`);
  await page.getByRole('button', { name: es ? /^Editar .*acme/ : /^Edit .*acme/ }).click();
  const modal = page.locator('.modal');
  await modal.waitFor();
  await check('editor', modal);
  await modal.getByText(es ? 'Cambiar el nombre de la variable' : 'Change the variable name').click();
  const variable = modal.getByLabel(es ? 'Nombre de la variable' : 'Variable name');
  if ((await variable.inputValue()) !== 'GITHUB_TOKEN') bad(tag, `the name in use is “${await variable.inputValue()}”`);
  await variable.scrollIntoViewIfNeeded();
  await check('editor-advanced', modal);
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const deployment of Object.keys(EXPECT))
      for (const w of [1440, 768, 360])
        for (const scheme of ['light', 'dark'])
          await run(browser, deployment, w, scheme, 'es-ES').catch((e) =>
            bad(`${deployment}-${w}-${scheme}`, e.message.slice(0, 300)),
          );
    await run(browser, 'github-actions', 1440, 'light', 'en-US').catch((e) => bad('en', e.message.slice(0, 300)));
  } finally {
    await browser.close();
  }
  console.log(problems.length ? `\n${problems.length} problems` : '\nno problems');
  process.exit(problems.length ? 1 : 0);
})();
