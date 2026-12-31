// Screenshots of the administration documentation (PNG; converted to WebP with sharp afterwards).
//   node scripts/dev/serve.ts dist-admin 8081 & NODE_PATH=/pw/node_modules node scripts/e2e/docs-shots.ts
import { chromiumFromE2e } from '../utils/playwright.ts';
const chromium = chromiumFromE2e();
import fs from 'node:fs';
const REAL = process.env.REAL_BASE || 'http://localhost:8081';
const OUT = process.env.OUT || 'dist-tmp/docshots';

const SEED = JSON.stringify([
  { k: 'set', file: 'config', key: 'period', value: { mode: 'custom', start: '09-01', months: 12 } },
  { k: 'add', file: 'config', key: 'exclude', value: 'luis' },
  {
    k: 'upsert',
    file: 'config',
    key: 'people',
    id: 'zoe',
    value: { id: 'zoe', name: 'Zoe Tester', accounts: [{ platform: 'github', login: 'zoe-test' }] },
  },
  {
    k: 'upsert',
    file: 'rules',
    key: 'badges',
    id: 'night-shift',
    value: {
      id: 'night-shift',
      icon: 'moon',
      rarity: 'auto',
      name: { en: 'Night shift', es: 'Turno de noche' },
      when: { metric: 'nightPct', gte: 40 },
    },
    replace: true,
  },
]);
const config = [
  'title: Acme Wrapped',
  'languages: [es, en]',
  'timezone: Europe/Madrid',
  'period:',
  '  mode: calendar-year',
  'publish_on: "12-01"',
  'visibility: public',
  'people_mode: all-contributors',
  'history: all',
  'sources:',
  '  - type: github',
  '    org: acme',
  '    token_env: GITHUB_TOKEN',
  '    repos: { include: ["*"], exclude: [legacy_*], archived: false, forks: false }',
  'people: []',
  'exclude: [bot-1]',
  'admins:',
  '  - ana',
  'auth:',
  '  providers:',
  '    - { type: github, client_id: Iv1.test, proxy: "https://auth.example.org" }',
  '    - { type: gitlab, host: gitlab.example.com, client_id: gl-test, label: Acme GitLab }',
  '',
].join('\n');
const workflow = 'name: wrapped\non:\n  schedule: [{ cron: "0 5 * * 1" }]\n  workflow_dispatch:\n';
const b64 = (s: string) => Buffer.from(s).toString('base64');
const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString();

(async () => {
  const browser = await chromium.launch();
  for (const [lang, locale] of [
    ['en', 'en-US'],
    ['es', 'es-ES'],
  ]) {
    fs.mkdirSync(`${OUT}/${lang}`, { recursive: true });
    for (const draft of [false, true]) {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        deviceScaleFactor: 2,
        locale,
        colorScheme: 'light',
        reducedMotion: 'reduce',
      });
      const page = await ctx.newPage();
      // the state of the credentials of a GitHub Actions instance, without the service worker so that the routes see every request
      await page.addInitScript(() => {
        delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker;
      });
      await page.route('**/data/config.json', async (route) => {
        const res = await route.fetch();
        await route.fulfill({ response: res, json: { ...(await res.json()), deployment: 'github-actions' } });
      });
      await page.route('**/data/credentials.json', (route) =>
        route.fulfill({
          json: {
            at: ago(1),
            sources: [
              {
                source: 0,
                type: 'github',
                label: 'acme',
                credentials: [{ field: 'token_env', name: 'GITHUB_TOKEN', state: 'present' }],
              },
            ],
          },
        }),
      );
      await page.addInitScript(
        (o) => {
          sessionStorage.setItem(
            'gw:session',
            JSON.stringify({
              provider: 'github',
              login: 'ana',
              name: 'Ana (demo)',
              token: 'ghs_fake',
              expiresAt: Date.now() + 8 * 3600e3,
              scope: '',
            }),
          );
          if (o.draft) sessionStorage.setItem('gw:draft', o.seed);
        },
        { draft, seed: SEED },
      );
      await page.route('https://api.github.com/**', (route) => {
        const p = new URL(route.request().url()).pathname;
        const json = (b: unknown, s = 200) =>
          route.fulfill({
            status: s,
            contentType: 'application/json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify(b),
          });
        if (p === '/repos/acme/wrapped/contents/config/wrapped.yml')
          return json({ content: b64(config), sha: 'a', encoding: 'base64' });
        if (p.startsWith('/repos/acme/wrapped/contents/config/rules.yml')) return json({}, 404);
        if (p === '/repos/acme/wrapped/contents/.github/workflows/wrapped.yml')
          return json({ content: b64(workflow), sha: 'b', encoding: 'base64' });
        if (p.endsWith('/runs'))
          return json({
            workflow_runs: [
              {
                id: 3,
                run_number: 43,
                status: 'completed',
                conclusion: 'success',
                event: 'schedule',
                created_at: ago(1),
                updated_at: new Date(Date.now() - 864e5 + 195000).toISOString(),
                html_url: 'https://github.com/acme/wrapped/actions/runs/3',
                actor: { login: 'github-actions[bot]' },
              },
              {
                id: 2,
                run_number: 42,
                status: 'completed',
                conclusion: 'success',
                event: 'workflow_dispatch',
                created_at: ago(8),
                updated_at: new Date(Date.now() - 8 * 864e5 + 172000).toISOString(),
                html_url: 'https://github.com/acme/wrapped/actions/runs/2',
                actor: { login: 'ana' },
              },
              {
                id: 1,
                run_number: 41,
                status: 'completed',
                conclusion: 'failure',
                event: 'schedule',
                created_at: ago(15),
                updated_at: new Date(Date.now() - 15 * 864e5 + 61000).toISOString(),
                html_url: 'https://github.com/acme/wrapped/actions/runs/1',
                actor: { login: 'github-actions[bot]' },
              },
            ],
          });
        if (/^\/users\//.test(p)) return json({ login: 'zoe-test', name: 'Zoe Tester' });
        return json({}, 404);
      });
      const go = async (hash: string) => {
        await page.goto(`${REAL}/${hash}`);
        await page.waitForSelector('main#main');
        await page
          .locator('.skeleton[aria-busy="true"]')
          .first()
          .waitFor({ state: 'detached', timeout: 15000 })
          .catch(() => {});
        await page.waitForTimeout(900);
      };
      const shot = (name: string) => page.screenshot({ path: `${OUT}/${lang}/${name}.png` });
      if (!draft) {
        await go('#/admin');
        await shot('admin-dashboard');
        await page.setViewportSize({ width: 1440, height: 900 });
        await go('#/admin/people');
        await shot('admin-people');
        await page.setViewportSize({ width: 1280, height: 900 });
        await go('#/admin/people/org-0');
        await shot('admin-person');
        await go('#/admin/people/new');
        await page.locator('.modal input').first().fill('Zoe Tester');
        await page.locator('.modal .btn-primary').last().click();
        await page.locator('.modal input[type=text]').last().fill('zoe-test');
        await page
          .locator('.modal .btn-outline', { hasText: /^(Add|Añadir)$/ })
          .first()
          .click();
        await page.waitForTimeout(700);
        await shot('admin-add-person');
        await go('#/admin/data');
        await shot('admin-data');
        const credentials = page.locator('.card', { has: page.locator('li.source details') }).first();
        await credentials.locator('summary').first().click();
        await credentials.screenshot({ path: `${OUT}/${lang}/admin-credentials.png` });
        await go('#/admin/settings');
        await page.waitForSelector('.screen-list');
        await shot('admin-settings');
        await go('#/admin/years');
        await page.waitForSelector('.years-table');
        await shot('admin-years');
        await go('#/admin/studio');
        await shot('admin-studio');
        await go('#/admin/studio/new');
        const names = page.locator('.modal .float-field input[type=text]');
        await names.nth(0).fill('Guerrero del fin de semana');
        await names.nth(1).fill('Weekend warrior');
        await page.waitForTimeout(700);
        await shot('admin-rule-editor');
        await go('#/admin/signin');
        await shot('admin-signin');
        await go('#/admin/signin/new');
        await page.locator('.modal .btn-primary').last().click();
        await page.waitForTimeout(300);
        await shot('admin-provider-wizard');
        await go('#/admin/sync');
        await page.waitForSelector('.runs');
        await shot('admin-sync');
      } else {
        await go('#/admin/changes');
        await page.waitForSelector('.diff');
        await shot('admin-changes');
      }
      await ctx.close();
    }
  }
  await browser.close();
})();
