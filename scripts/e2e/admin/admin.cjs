// End-to-end test of the administration area with Playwright (in Docker, see the usage below).
//
//   node scripts/dev/serve.mjs dist-demo 8080 & node scripts/dev/serve.mjs dist-admin 8081 &
//   NODE_PATH=/pw/node_modules PLAYWRIGHT_BROWSERS_PATH=/pw/browsers node scripts/e2e/admin/admin.cjs
//
// Walks every page, every modal and every wizard at 1440, 1024, 768, 420 and 360 px in light and dark, in the demo (#/demo/admin)
// and in an instance with providers and administrators; checks console, CSP, horizontal scroll and touch sizes, and takes screenshots.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const DEMO = process.env.DEMO_BASE || 'http://localhost:8080';
const REAL = process.env.REAL_BASE || 'http://localhost:8081';
const OUT = process.env.OUT || 'dist-tmp/shots';
const ONLY = process.env.ONLY || '';
const WIDTHS = (process.env.WIDTHS || '1440,1024,768,420,360').split(',').map(Number);
const SCHEMES = (process.env.SCHEMES || 'light,dark').split(',');
fs.mkdirSync(OUT, { recursive: true });

const problems = [];
const bad = (where, what) => {
  problems.push(`${where}: ${what}`);
  console.log(`  ✗ ${where}: ${what}`);
};
const ok = (what) => console.log(`  ✓ ${what}`);

/** What GitHub would answer, so that the flows run with no network. */
function mockGithub(page, state = {}) {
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
    '  - ana # the owner',
    'auth:',
    '  providers:',
    '    - { type: github, client_id: Iv1.test, proxy: "https://auth.example.org" }',
    '    - { type: gitlab, host: gitlab.example.com, client_id: gl-test, label: Acme GitLab, visible: false }',
    '',
  ].join('\n');
  const workflow = 'name: wrapped\non:\n  schedule: [{ cron: "0 5 * * 1" }]\n  workflow_dispatch:\n';
  const b64 = (s) => Buffer.from(s).toString('base64');
  state.calls = state.calls || [];
  state.runs = state.runs || [
    {
      id: 11,
      run_number: 41,
      status: 'completed',
      conclusion: 'success',
      event: 'schedule',
      created_at: new Date(Date.now() - 6 * 864e5).toISOString(),
      updated_at: new Date(Date.now() - 6 * 864e5 + 180000).toISOString(),
      html_url: 'https://github.com/acme/wrapped/actions/runs/11',
      actor: { login: 'github-actions[bot]' },
    },
    {
      id: 10,
      run_number: 40,
      status: 'completed',
      conclusion: 'failure',
      event: 'workflow_dispatch',
      created_at: new Date(Date.now() - 13 * 864e5).toISOString(),
      updated_at: new Date(Date.now() - 13 * 864e5 + 60000).toISOString(),
      html_url: 'https://github.com/acme/wrapped/actions/runs/10',
      actor: { login: 'ana' },
    },
  ];
  return page.route('https://api.github.com/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const m = req.method();
    state.calls.push(`${m} ${p}`);
    const json = (body, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(body),
      });
    if (m === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      });
    if (p === '/repos/acme/wrapped') return json({ default_branch: 'main' });
    if (p === '/repos/acme/wrapped/git/ref/heads/main') return json({ object: { sha: 'abc123' } });
    if (p === '/repos/acme/wrapped/git/refs' && m === 'POST') return json({}, 201);
    if (p === '/repos/acme/wrapped/pulls' && m === 'POST')
      return json({ html_url: 'https://github.com/acme/wrapped/pull/7' }, 201);
    if (p === '/repos/acme/wrapped/contents/config/wrapped.yml')
      return m === 'PUT'
        ? json({})
        : state.noConfig
          ? json({}, 404)
          : json({ content: b64(state.config || config), sha: 'cfg1', encoding: 'base64' });
    if (p === '/repos/acme/wrapped/contents/config/rules.yml') return m === 'PUT' ? json({}) : json({}, 404);
    if (p === '/repos/acme/wrapped/contents/.github/workflows/wrapped.yml')
      return json({ content: b64(workflow), sha: 'wf1', encoding: 'base64' });
    if (p === '/repos/acme/wrapped/actions/workflows/wrapped.yml/runs')
      return state.runsStatus ? json({}, state.runsStatus) : json({ workflow_runs: state.runs });
    if (p === '/repos/acme/wrapped/actions/workflows/wrapped.yml/dispatches') {
      state.dispatched = Date.now();
      state.runs = [
        {
          id: 12,
          run_number: 42,
          status: 'queued',
          conclusion: null,
          event: 'workflow_dispatch',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          html_url: 'https://github.com/acme/wrapped/actions/runs/12',
          actor: { login: 'ana' },
        },
        ...state.runs,
      ];
      state.step = 0;
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    if (/^\/users\/[\w-]+$/.test(p))
      return /missing/.test(p)
        ? json({ message: 'Not Found' }, 404)
        : json({ login: p.split('/').pop(), name: 'Zoe Tester' });
    return json({ message: 'unexpected' }, 500);
  });
}

async function session(browser, o) {
  const ctx = await browser.newContext({
    viewport: { width: o.w, height: o.h || Math.round(o.w * 0.62) < 700 ? 800 : Math.round(o.w * 0.62) },
    colorScheme: o.scheme || 'light',
    locale: o.locale || 'en-US',
    reducedMotion: o.motion ? 'no-preference' : 'reduce',
    deviceScaleFactor: 1,
    hasTouch: o.w < 800,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => {
    if (!/auth\.example\.org|gitlab\.example\.com|dispatches$/.test(r.url()))
      errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
  });
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__csp.push(
        `${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}:${e.columnNumber} ${e.sample}`,
      ),
    );
  });
  if (o.seed)
    await page.addInitScript((s) => {
      for (const [k, v] of Object.entries(s)) if (!sessionStorage.getItem(k)) sessionStorage.setItem(k, v);
    }, o.seed);
  return { ctx, page, errors };
}

const adminSession = (login = 'ana') => ({
  'gw:session': JSON.stringify({
    provider: 'github',
    login,
    name: 'Ana (demo)',
    token: 'ghs_faketoken',
    expiresAt: Date.now() + 8 * 3600e3,
    scope: '',
  }),
});
const SEED_OPS = JSON.stringify([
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

async function settle(page) {
  await page.waitForSelector('main#main', { timeout: 15000 });
  // Locators, not waitForFunction: that one compiles code in the page, which the CSP of the site rightly forbids.
  await page
    .locator('.skeleton[aria-busy="true"]')
    .first()
    .waitFor({ state: 'detached', timeout: 15000 })
    .catch(() => {});
  await page.waitForTimeout(250);
}
const go = async (page, base, hash) => {
  await page.goto(`${base}/${hash}`);
  await settle(page);
};
const shot = async (page, name) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
};
const shotFull = async (page, name) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
};

const NAMED = new Set([
  'button',
  'link',
  'checkbox',
  'switch',
  'radio',
  'combobox',
  'textbox',
  'searchbox',
  'spinbutton',
  'slider',
  'listbox',
  'tab',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
]);
/** Controls without an accessible name, read from the accessibility tree: text hidden by width no longer names anything. */
/**
 * The accessibility tree of the page. Chromium sometimes never answers this call on the story player (#/wrapped), and the
 * walk stayed there for good. The cause is not known: the call has a time limit, and running out of it is reported.
 */
async function axTree(cdp, ms = 30000) {
  let timer;
  const limit = new Promise((done) => {
    timer = setTimeout(() => done(null), ms);
  });
  const tree = await Promise.race([cdp.send('Accessibility.getFullAXTree'), limit]);
  clearTimeout(timer);
  return tree;
}

async function nameless(page) {
  const cdp = await page.context().newCDPSession(page);
  const tree = await axTree(cdp);
  if (!tree) {
    cdp.detach().catch(() => {});
    return [`no accessibility tree after 30 s at ${page.url()}: the names of its controls stay unchecked`];
  }
  const { nodes } = tree;
  const out = [];
  for (const n of nodes) {
    if (n.ignored || !NAMED.has(n.role?.value) || String(n.name?.value || '').trim()) continue;
    const { node } = await cdp
      .send('DOM.describeNode', { backendNodeId: n.backendDOMNodeId })
      .catch(() => ({ node: null }));
    const a = node?.attributes || [];
    const cls = a.indexOf('class');
    out.push(
      `control without accessible name:  ${n.role.value} ${node ? node.localName : '?'}${cls < 0 ? '' : '.' + a[cls + 1].trim().replace(/\s+/g, '.')}`,
    );
  }
  await cdp.detach();
  return out;
}

/** Automatic checks of what is on screen. */
async function audit(page, where, w) {
  const r = await page.evaluate((narrow) => {
    const out = [];
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1)
      out.push(`horizontal scroll of the page (${de.scrollWidth} > ${de.clientWidth})`);
    const name = (el) =>
      `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const scope = document.querySelector('.modal, .drawer') || document.querySelector('.adm') || document.body;
    // a dialog or a panel never leaves the screen
    for (const el of document.querySelectorAll('.modal, .drawer')) {
      const b = el.getBoundingClientRect();
      if (b.left < -1 || b.right > de.clientWidth + 1)
        out.push(`${name(el)} leaves the screen (${Math.round(b.left)}..${Math.round(b.right)} of ${de.clientWidth})`);
    }
    // controls that are not the 44 px of a finger on narrow screens
    if (narrow) {
      const seen = new Set();
      for (const el of scope.querySelectorAll(
        'button, a.btn, a.snav-link, select, input:not([type=hidden]), .chip, .nav-link, [role=tab], [role=menuitem], .more-link, .bnav-link, summary',
      )) {
        if (!vis(el)) continue;
        if (el.closest('thead') && el.closest('thead').getBoundingClientRect().width < 3) continue;
        if (
          el.closest('.sr') ||
          el.classList.contains('sr') ||
          (getComputedStyle(el).position === 'absolute' && el.getBoundingClientRect().width < 3)
        )
          continue;
        const r = el.getBoundingClientRect();
        const box = el.matches('input[type=checkbox],input[type=radio]')
          ? (el.closest('label,td,th') || el).getBoundingClientRect()
          : r;
        if (
          (box.height < 43.5 || box.width < 43.5) &&
          !el.matches(
            '[data-region=tokens] .badge .btn, [data-region=tokens] input, .radio-card input, .switch input, .search-box input',
          )
        ) {
          const k = name(el) + (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 18);
          if (!seen.has(k)) {
            seen.add(k);
            out.push(
              `small touch target ${Math.round(box.width)}x${Math.round(box.height)}: ${name(el)} “${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24)}”`,
            );
          }
        }
      }
    }
    // buttons, chips and switches of one group never touch: at least 6 px between neighbours, sideways and when they wrap
    const tight = new Set();
    for (const parent of [...scope.querySelectorAll('*'), ...document.querySelectorAll('.topbar, .topbar *')]) {
      if (
        parent.matches(
          '.btn-group, .nav-tabs, .bnav, .dtable-sort, thead, .th-sort, .snav, .snav-group, .more-list, .crumbs, .stepper, [data-region=tokens], .pager, .menu-list, .menu-pop, .dropdown-menu',
        )
      )
        continue;
      const kids = [...parent.children].filter(
        (k) => k.matches('button, a.btn, .chip, .switch, .menu > button') && vis(k),
      );
      for (let i = 0; i < kids.length; i++)
        for (let j = i + 1; j < kids.length; j++) {
          const a = kids[i].getBoundingClientRect(),
            b = kids[j].getBoundingClientRect();
          const dx = Math.max(a.left - b.right, b.left - a.right),
            dy = Math.max(a.top - b.bottom, b.top - a.bottom);
          const sameRow = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2;
          const sameCol = Math.min(a.right, b.right) - Math.max(a.left, b.left) > Math.min(a.width, b.width) / 2;
          if ((sameRow && dx < 5.5) || (sameCol && !sameRow && dy < 5.5 && !kids[i].matches('.switch')))
            tight.add(
              `${name(parent)}: “${(kids[i].getAttribute('aria-label') || kids[i].textContent || '').trim().slice(0, 18)}” and “${(kids[j].getAttribute('aria-label') || kids[j].textContent || '').trim().slice(0, 18)}” (${Math.round(sameRow ? dx : dy)} px)`,
            );
        }
    }
    for (const t of tight) out.push(`buttons touching ${t}`);
    // boxes whose content spills out sideways
    for (const el of scope.querySelectorAll(
      '.card, .kpi, .rule, .pcard, .source, .modal, .drawer, .radio-card, .changes li, .listing li, .runs li, .toolbar',
    )) {
      if (!vis(el)) continue;
      const s = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 2 && !/auto|scroll|hidden/.test(s.overflowX))
        out.push(`overflows ${name(el)} (${el.scrollWidth} > ${el.clientWidth})`);
    }
    for (const el of scope.querySelectorAll('button, a.btn'))
      if (vis(el) && !(el.getAttribute('aria-label') || el.textContent || el.title || '').trim())
        out.push(`button without a name: ${name(el)}`);
    for (const el of scope.querySelectorAll('img:not([alt])')) out.push('image without alt');
    // Duplicate ids break labels.
    const ids = new Map();
    for (const el of document.querySelectorAll('[id]')) ids.set(el.id, (ids.get(el.id) || 0) + 1);
    for (const [id, n] of ids) if (n > 1) out.push(`repeated id: ${id}`);
    return out;
  }, w < 768);
  if (w === 360) for (const m of await nameless(page)) r.push(m);
  for (const m of r) bad(where, m);
  const csp = await page.evaluate(() => window.__csp || []);
  for (const c of csp) bad(where, `CSP: ${c}`);
  await page.evaluate(() => {
    window.__csp = [];
  });
}

const t = (s) => s; // texts are read in English
const click = (page, role, name, o = {}) =>
  page
    .getByRole(role, { name, ...(typeof name === 'string' ? { exact: true } : {}), ...o })
    .first()
    .click();
/** A dialog takes the focus one frame after it is painted: keys sent before that reach the page behind it. */
const focusInDialog = (page) =>
  page.waitForSelector(':is([role=dialog], [role=alertdialog]):focus-within', { timeout: 5000 });
async function pick(page, label, optionText) {
  const btn = page
    .locator('.select-field', { has: page.locator('.float-label', { hasText: label }) })
    .locator('button.select-btn')
    .first();
  await btn.click();
  await page.getByRole('option', { name: optionText, exact: false }).first().click();
}

/** The editor of badges and archetypes: one of its four sections. */
const section = (page, name) => page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
/** The name of a rule in one language, in the section of the texts. */
async function ruleName(page, lang) {
  await section(page, 'Texts');
  await page.getByRole('tab', { name: new RegExp(`^${lang}\\b`) }).click();
  return page.getByRole('textbox', { name: 'Name', exact: true });
}
/** A button of the editor that closes it. */
async function closeEditor(page, name) {
  await page.getByRole('button', { name, exact: true }).click();
  await page.locator('.modal').waitFor({ state: 'detached' });
}

/** The walk: every page and every dialog, at one width and one scheme. */
async function walk(browser, mode, base, w, scheme, locale) {
  const tag = `${mode}-${locale.slice(0, 2)}-${w}-${scheme}`;
  const real = mode === 'real';
  const en = locale.startsWith('en');
  const api = {};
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
  const open = async (hash, name, fn) => {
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

/** Every platform: its account form, its source form and its sign-in form, plus the lists with accounts of several servers and long names. */
const ACCOUNT_CASES = [
  ['GitHub', 'github', 'octocat', 'bad name!'],
  ['GitLab', 'gitlab', 'ana', 'a b'],
  ['Bitbucket Cloud', 'bitbucket', '557058:1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', 'nickname'],
  ['Bitbucket Server / Data Center', 'bitbucket-server', 'ana', 'a b'],
  ['Gitea', 'gitea', 'ana', 'a b'],
  ['Forgejo', 'forgejo', 'ana', 'a b'],
  ['Codeberg', 'codeberg', 'ana', 'a b'],
  ['Azure DevOps', 'azure-devops', 'ana@example.com', 'ana'],
  ['SourceHut', 'sourcehut', '~ana', 'a b'],
  ['Gerrit', 'gerrit', 'ana', 'a b'],
  ['Git (e-mail address)', 'git', 'ana@example.com', 'ana'],
];
const SOURCE_NAMES = [
  'GitHub',
  'GitLab',
  'Bitbucket Cloud',
  'Bitbucket Server / Data Center',
  'Gitea',
  'Forgejo',
  'Codeberg',
  'Gogs',
  'Azure DevOps',
  'SourceHut',
  'Gerrit',
  'Git (local)',
  'Git (remote URL)',
];
const SIGNIN_NAMES = ['GitHub', 'GitLab', 'Bitbucket Cloud', 'Gitea', 'Forgejo', 'Codeberg', 'Azure DevOps'];
const LONG = 'Maximiliana-Alexandra Fernández de la Santísima Trinidad y Villaseñor';
const MANY = [
  {
    platform: 'gitea',
    host: 'git.internal.engineering.example-company.test',
    login: 'maximiliana.alexandra.fernandez',
  },
  { platform: 'gitea', host: 'git.two.test', login: 'maxi' },
  { platform: 'forgejo', host: 'forge.example.org', login: 'maxi' },
  { platform: 'bitbucket', login: '557058:c0b72ad0-1cb5-4018-9cdc-0cde8492c443' },
  { platform: 'azure-devops', login: 'maximiliana' },
  { platform: 'git', login: 'maxi' },
  { platform: 'sourcehut', login: '~maxi' },
  { platform: 'gerrit', host: 'gerrit.example.com', login: 'maxi' },
];
const PLATFORM_CONFIG = [
  'title: Acme Wrapped',
  'sources:',
  '  - { type: github, org: acme }',
  '  - { type: gitlab, host: gitlab.example.com, groups: [tools] }',
  '  - { type: gitea, host: git.internal.engineering.example-company.test, owners: [platform-engineering, developer-experience] }',
  '  - { type: gitea, host: git.two.test, owners: [core] }',
  '  - { type: codeberg, owners: [acme] }',
  '  - { type: gogs, host: gogs.example.com, owners: [team] }',
  '  - { type: azure-devops, organization: contoso }',
  '  - { type: git-remote, url: "git@git.example.com:team/a-repository-with-a-very-long-name.git" }',
  '  - { type: svn-next, address: somewhere }',
  'people: []',
  'admins: [ana]',
  'auth:',
  '  providers:',
  '    - { type: gitea, host: git.two.test, client_id: abc }',
  '',
].join('\n');

async function platforms(browser, w, scheme, locale = 'en-US') {
  const en = locale.startsWith('en');
  const tag = `${w}-${scheme}${en ? '' : '-es'}`;
  const dir = path.join(OUT, tag);
  fs.mkdirSync(dir, { recursive: true });
  const s = await session(browser, { w, h: w < 500 ? 800 : 900, scheme, locale, seed: adminSession() });
  const { page } = s;
  await mockGithub(page, { config: PLATFORM_CONFIG });
  await page.route('**/data/index.json', async (route) => {
    const res = await route.fetch();
    const rows = await res.json();
    rows[0] = { ...rows[0], name: LONG, accounts: [...rows[0].accounts, ...MANY] };
    await route.fulfill({ response: res, json: rows });
  });
  const snap = async (name) => {
    await page.screenshot({ path: path.join(dir, `${name}.png`) });
    await audit(page, `${tag} ${name}`, w);
  };
  /** A dialog taller than the screen is seen whole: the window grows while it is captured. */
  const tall = async (name) => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: w, height: 1900 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(dir, `${name}.png`) });
    await audit(page, `${tag} ${name}`, w);
    await page.setViewportSize(size);
  };
  const choose = async (field, option) => {
    await field.locator('button.select-btn').click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };

  await go(page, REAL, '#/admin/people');
  await page.waitForSelector('.dtable');
  await snap('people');
  await go(page, REAL, `#/admin/people/org-0`);
  await page.waitForSelector('.drawer');
  await page.waitForTimeout(300);
  await tall('drawer-accounts');
  if (en) {
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    const form = page.locator('.acct-form');
    const select = form.locator('.select-field');
    await select.locator('button.select-btn').click();
    await tall('account-platforms');
    await page.keyboard.press('Escape');
    for (const [name, id, good, wrong] of ACCOUNT_CASES) {
      await choose(select, name);
      const host = form.locator('.host-field input');
      const login = form.locator('input.form-control').nth((await host.count()) ? 1 : 0);
      await login.fill(wrong);
      await form.scrollIntoViewIfNeeded();
      await tall(`account-${id}-error`);
      await login.fill(good);
      if (await host.count()) {
        const chip = form.locator('.host-field .chip').first();
        if (await chip.count()) await chip.click();
        else await host.fill(`${id}.example.com`);
      }
      if (id === 'azure-devops') {
        await form.getByLabel('Directory (tenant) ID').fill('123');
        await tall(`account-${id}-identity-error`);
        await form.getByLabel('Directory (tenant) ID').fill('');
      }
      await tall(`account-${id}`);
      if (await page.getByRole('button', { name: 'Add to the changes' }).isDisabled())
        bad(tag, `does not let the account of ${id} be added`);
    }
    await page.keyboard.press('Escape');
    // the assistant with accounts of several platforms
    await go(page, REAL, '#/admin/people/new');
    await page.waitForSelector('.modal');
    await page.getByLabel('Name shown').fill(LONG);
    await click(page, 'button', 'Next');
    const wiz = page.locator('.modal');
    for (const [name, server, login] of [
      ['Gitea', 'git.one.test', 'zoe'],
      ['Gitea', 'git.two.test', 'zoe'],
      ['Git (e-mail address)', null, 'zoe.tester.with.a.long.address@engineering.example.com'],
    ]) {
      await choose(wiz.locator('.select-field').first(), name);
      if (server) await wiz.locator('.host-field input').fill(server);
      await wiz
        .locator('.acct-form input.form-control')
        .nth(server ? 1 : 0)
        .fill(login);
      await wiz.getByRole('button', { name: 'Add', exact: true }).click();
    }
    await tall('wizard-accounts');
    await click(page, 'button', 'Next');
    await click(page, 'button', 'Next');
    await tall('wizard-review');
    await click(page, 'button', 'Add to the changes');
  }
  // merge
  await go(page, REAL, '#/admin/people');
  await page.waitForSelector('.dtable');
  await page
    .getByRole('button', { name: en ? 'Merge people' : 'Fusionar personas' })
    .first()
    .click();
  await page.waitForSelector('.modal');
  const selects = page.locator('.modal .select-field');
  await selects.nth(1).locator('button.select-btn').click();
  await tall('merge-options');
  await page.locator('.modal [role=option]').nth(1).click();
  await tall('merge');
  await page.keyboard.press('Escape');
  // the filter of accounts
  if (en) {
    // a phone folds the filters into one button, and so does the width beside the sidebar when there are five of them
    const folded = page.locator('.adm-toolbar .filters-toggle');
    if (await folded.isVisible()) await folded.click();
    await page
      .locator('#ppl-filters')
      .getByRole('button', { name: /^Accounts/ })
      .first()
      .click();
    await tall('people-filter');
    await page.keyboard.press('Escape');
  }
  // sources
  await go(page, REAL, '#/admin/data');
  await page.waitForSelector('.source-list');
  await page.locator('.source-list').first().scrollIntoViewIfNeeded();
  await tall('sources'); // the sources; the credentials are listed after them
  if (en) {
    await page.getByRole('button', { name: 'Add a source' }).first().click();
    await page.waitForSelector('.modal');
    const modal = page.locator('.modal');
    for (const name of SOURCE_NAMES) {
      await choose(modal.locator('.select-field').first(), name);
      await tall(
        `source-${name
          .replace(/[^A-Za-z]+/g, '-')
          .replace(/-$/, '')
          .toLowerCase()}`,
      );
    }
    // errors of a source
    await choose(modal.locator('.select-field').first(), 'Gitea');
    // the variable is under “advanced”
    await modal.locator('summary', { hasText: 'Change the variable name' }).click();
    await modal.getByLabel('Server', { exact: true }).fill('not a host');
    await modal.getByLabel('Variable name').fill('not valid');
    await tall('source-errors');
    await modal.getByLabel('Server', { exact: true }).fill('git.two.test');
    await modal.getByLabel('Variable name').fill('GITEA_TOKEN');
    await modal.getByLabel('Organizations or users').fill('core,');
    if (await page.getByRole('button', { name: 'Save source' }).isDisabled())
      bad(tag, 'does not let the Gitea source be saved');
    await page.getByRole('button', { name: 'Save source' }).click();
    await page.waitForTimeout(200);
    // edit a source of another platform
    await page.getByRole('button', { name: /Edit .*a-repository/ }).click();
    await page.waitForSelector('.modal');
    await tall('source-edit-git-remote');
    await page.keyboard.press('Escape');
  }
  // sign-in
  await go(page, REAL, '#/admin/signin');
  await page.waitForSelector('.pcard');
  await tall('signin');
  if (en) {
    for (const name of SIGNIN_NAMES) {
      const id = name
        .replace(/[^A-Za-z]+/g, '-')
        .replace(/-$/, '')
        .toLowerCase();
      await go(page, REAL, '#/admin/signin/new');
      await page.waitForSelector('.modal');
      const radio = page.getByRole('radio', { name: new RegExp(`^${name}`) });
      await radio.check({ force: true });
      if (name === 'GitHub') await tall('signin-wizard-1');
      await click(page, 'button', 'Next');
      await tall(`signin-${id}-2`);
      await click(page, 'button', 'Next');
      const modal = page.locator('.modal');
      if (await modal.locator('.host-field input').count())
        await modal.locator('.host-field input').fill(`${id}.example.com`);
      if (
        (await modal.getByLabel('Sign-in service address').count()) &&
        !['Gitea', 'Forgejo', 'Codeberg'].includes(name)
      )
        await modal.getByLabel('Sign-in service address').fill('https://auth.example.org');
      await modal.getByLabel('Client ID').fill('abc123');
      await tall(`signin-${id}-3`);
      await click(page, 'button', 'Next');
      await tall(`signin-${id}-4`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('.modal', { state: 'detached' });
    }
  }
  for (const e of s.errors.filter(
    (x) => !/Refused to connect|auth\.example\.org|gitlab\.example\.com|status of 404/.test(x),
  ))
    bad(tag, e);
  await s.ctx.close();
  ok(`plataformas ${tag}`);
}

/** The people page, its panel and the fields that hold lists: states, links to profiles, keyboard and paste. */
async function peopleFlows(browser, w) {
  const api = {};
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
  const drafted = async (text) => {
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
  const link = (name) =>
    page.locator('.dtable .acct-list:not(.acct-under) a[data-region="profile"]', { hasText: name }).first();
  const gl = link('gitlab.example.com/ana.dev');
  if ((await gl.getAttribute('href')) !== 'https://gitlab.example.com/ana.dev')
    bad('profiles', `own GitLab: ${await gl.getAttribute('href')}`);
  if ((await gl.getAttribute('target')) !== '_blank' || (await gl.getAttribute('rel')) !== 'noopener noreferrer')
    bad('profiles', 'no safe new tab');
  if (!/profile on GitLab, opens in a new tab/.test(await gl.getAttribute('aria-label')))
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
  const paste = (text) =>
    page.evaluate((t) => {
      const d = new DataTransfer();
      d.setData('text', t);
      document.activeElement.dispatchEvent(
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
      const box = document.querySelector('.dtable .tablewrap');
      const tops = [...document.querySelectorAll('.adm-toolbar .search-box, .adm-toolbar .filter')]
        .filter((e) => e.getClientRects().length)
        .map((e) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2));
      return {
        over: box.scrollWidth - box.clientWidth,
        rows: new Set(tops).size,
        at: [...document.querySelectorAll('.adm-toolbar, .adm-toolbar .search-box, .adm-toolbar .filter')]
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

/** Number, sparkline and text of a row sit on one centre line. */
async function oneLine(page, w) {
  const off = await page.evaluate(() => {
    const mid = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const b = r.getBoundingClientRect();
      return b.top + b.height / 2;
    };
    const box = (el) => {
      const b = el.getBoundingClientRect();
      return b.top + b.height / 2;
    };
    const shown = (el) => el && el.getClientRects().length > 0;
    return [...document.querySelectorAll('.dtable tbody tr')].slice(0, 6).flatMap((tr) => {
      const n = tr.querySelector('.cell-spark b');
      const at = mid(n);
      const out = [];
      const svg = tr.querySelector('.cell-spark svg');
      if (shown(svg)) out.push(['sparkline', box(svg) - at]);
      const date = tr.querySelector('.cell-date');
      if (shown(date) && getComputedStyle(tr).display === 'table-row') out.push(['date', mid(date) - at]);
      out.push(['cell', box(n.closest('td')) - at]);
      return out.filter(([, d]) => Math.abs(d) > 1).map(([k, d]) => `${k} ${d.toFixed(1)}px`);
    });
  });
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('.dtable .person-name b')]
      .filter((b) => b.scrollWidth > b.clientWidth)
      .map((b) => b.textContent),
  );
  if (cut.length) bad('names', `at ${w}px they are cut: ${cut.slice(0, 4).join(', ')}`);
  else ok(`names: whole at ${w}px`);
  if (off.length) bad('alignment', `at ${w}px: ${[...new Set(off)].slice(0, 4).join(', ')}`);
  else ok(`alignment: a single line at ${w}px`);
}

/** The finishing details: alignment, steady columns, merging without losing anything, the organisations of a person, focus rings. */
async function finishing(browser) {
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

  // the columns do not move with a sort, a filter, a search or a page
  for (const w of [1440, 1280, 1024]) {
    const s = await session(browser, { w, seed: adminSession() });
    const { page } = s;
    await mockGithub(page, {});
    const long = (i) => (i % 7 === 0 ? `Maximiliana-Alexandra Fernández de la Santísima Trinidad ${i}` : `Zed ${i}`);
    for (const file of ['index', 'summary']) {
      await page.route(`**/data/${file}.json`, async (route) => {
        const res = await route.fetch();
        const rows = await res.json();
        const more = Array.from({ length: 24 }, (_, i) => {
          const r = rows[i % rows.length];
          return {
            ...r,
            id: `more-${i}`,
            name: long(i),
            login: `zed${i}`,
            ...(file === 'index'
              ? {
                  accounts:
                    i % 7 === 0
                      ? [
                          {
                            platform: 'gitlab',
                            host: 'git.internal.engineering.example-company.test',
                            login: 'maximiliana.alexandra.fernandez',
                          },
                        ]
                      : r.accounts,
                }
              : {}),
          };
        });
        await route.fulfill({ response: res, json: [...rows, ...more] });
      });
    }
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    await page.waitForTimeout(300);
    const read = () =>
      page.evaluate(() => {
        const heads = [...document.querySelectorAll('.dtable thead th')]
          .filter((h) => h.getClientRects().length)
          .map((h) => Math.round(h.getBoundingClientRect().left));
        const spill = [...document.querySelectorAll('.dtable tbody td')]
          .filter(
            (td) =>
              td.getClientRects().length &&
              [...td.querySelectorAll('*')].some(
                (c) =>
                  c.getClientRects().length &&
                  !c.closest('[popover]') &&
                  c.getBoundingClientRect().right > td.getBoundingClientRect().right + 1.5,
              ),
          )
          .map((td) => td.getAttribute('data-label'));
        const box = document.querySelector('.dtable .tablewrap');
        return {
          heads: heads.join(' '),
          spill: [...new Set(spill)].join(' '),
          over: box.scrollWidth - box.clientWidth,
        };
      });
    const first = await read();
    const moved = [];
    const spilled = new Set();
    const check = async (what) => {
      await page.waitForTimeout(150);
      const now = await read();
      if (now.heads !== first.heads) moved.push(`${what}: ${now.heads}`);
      if (now.spill) spilled.add(`${what}: ${now.spill}`);
      if (now.over > 1) spilled.add(`${what}: caja +${now.over}`);
    };
    await check('al abrir');
    await page.locator('.th-sort', { hasText: 'Person' }).click();
    await check('reverse sort');
    await page.locator('.th-sort', { hasText: 'Commits' }).click();
    await check('sort by commits');
    await page.getByRole('button', { name: 'Next page' }).click();
    await check('another page');
    const search = page.getByLabel('Search a person').first();
    await search.fill('Maximiliana');
    await check('buscar');
    await shot(page, `flow-${w}-columns-search`);
    await search.fill('nobody at all');
    await page.waitForTimeout(150);
    await search.fill('');
    await check('after the empty state');
    if (moved.length) bad('columns', `at ${w}px they move (${first.heads}) ${moved.join(' | ')}`);
    else ok(`columns: still at ${w}px`);
    if (spilled.size) bad('columns', `at ${w}px overflowing ${[...spilled].join(' | ')}`);
    else ok(`columns: nothing overflows at ${w}px`);
    await s.ctx.close();
  }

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
      const set = (id, v) => {
        Object.assign(
          rows.find((r) => r.id === id),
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
        written = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString();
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
    const ring = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    const by = async (what, open) => {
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
    const file = await page.evaluate(() => getComputedStyle(document.querySelector('.modal .file-btn')).outlineStyle);
    if (file !== 'none') bad('focus', `import opened with the pointer: ring ${file}`);
    else ok('focus: import opened with the pointer, no ring');
    await page.keyboard.press('Escape');
    await go(page, REAL, '#/admin');
    await page.waitForSelector('.team-person');
    const face = page.locator('.team-person').first();
    const name = await face.getAttribute('aria-label');
    await face.click();
    await page.waitForSelector('.drawer');
    if (!(await page.locator('.drawer h2').innerText()).includes(name))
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
    const sent = [];
    // GitHub answers enough for the whole update: who is signed in, and organisations with no repositories.
    const answer = (route, body) =>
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

/** Every drawn shape sits in the middle of its button: the same room left and right, the same above and below, never outside. */
async function shapesCentred(page, at) {
  const off = await page
    .getByRole('radiogroup', { name: 'Shape' })
    .getByRole('radio')
    .evaluateAll((list) =>
      list
        .map((button) => {
          const b = button.getBoundingClientRect();
          const d = button.firstElementChild.getBoundingClientRect();
          const [l, r, t, u] = [d.left - b.left, b.right - d.right, d.top - b.top, b.bottom - d.bottom];
          return Math.abs(l - r) > 1 || Math.abs(t - u) > 1 || Math.min(l, r, t, u) < 0
            ? `${button.getAttribute('aria-label')} ${[l, r, t, u].map(Math.round).join('/')}`
            : '';
        })
        .filter(Boolean),
    );
  if (off.length) bad('shapes', `off centre at ${at}: ${off.join(', ')}`);
  else ok(`shapes: centred in their buttons at ${at}`);
}

/** Small things of the screens: menus at the edge, rules of the product in their editor, names of emblems and the head of a card. */
async function details(browser) {
  for (const w of [360, 420, 768, 1280])
    for (const scheme of ['light', 'dark']) {
      const s = await session(browser, { w, scheme, seed: adminSession() });
      const { page } = s;
      await mockGithub(page, {});
      const snap = async (name) => {
        if (w === 360 || w === 1280) await shot(page, `details-${w}-${scheme}-${name}`);
      };
      const at = `${w}px ${scheme}`;

      await go(page, REAL, '#/admin/studio');
      await page.waitForSelector('.gallery');
      await page.getByRole('button', { name: 'More actions' }).click();
      await page.waitForSelector('.menu-list');
      await page.waitForTimeout(350);
      await snap('menu');
      const list = await page.locator('.menu-list').boundingBox();
      if (list.x < 0 || list.x + list.width > w)
        bad('menu', `at ${at} it overflows: ${Math.round(list.x)}..${Math.round(list.x + list.width)}`);
      else ok(`menu: whole at ${at}`);
      await page.keyboard.press('Escape');

      for (const [id, name, kind] of [
        ['palindrome', 'Palindrome hour', 'badge'],
        ['cartographer', 'Cartographer', 'archetype'],
      ]) {
        await go(page, REAL, `#/admin/studio/${kind}:${id}`);
        await page.waitForSelector('.modal');
        await page.waitForTimeout(350);
        await snap(`builtin-${kind}`);
        // the preview names the badge: beside the form, or in the strip above it where there is no room
        const shown =
          kind === 'badge'
            ? await page.locator('.modal .badge-name:visible, .modal .ed-strip-name:visible').first().innerText()
            : name;
        const got = [
          await (await ruleName(page, 'EN')).inputValue(),
          await (await ruleName(page, 'ES')).inputValue(),
          shown,
        ];
        const errors = await page.locator('.modal .form-error').count();
        if (kind === 'badge') await shapesCentred(page, at);
        if (got[0] !== name || !got[1] || got[2] !== name || errors)
          bad('product rule', `${id} at ${at}: ${JSON.stringify(got)}, ${errors} errors`);
        else ok(`product rule: ${id} with its names at ${at}`);
        await closeEditor(page, 'Save');
        const draft = await page.evaluate(() => sessionStorage.getItem('gw:draft'));
        if (draft && draft !== '[]') bad('product rule', `saving without changes writes: ${draft.slice(0, 200)}`);
        else ok(`product rule: saving without changes writes nothing (${at})`);
      }

      await go(page, REAL, '#/admin/studio/archetype:cartographer');
      await page.waitForSelector('.modal');
      const figures = page.getByRole('radiogroup', { name: 'Figure' }).getByRole('radio');
      await figures.first().scrollIntoViewIfNeeded();
      await snap('emblems');
      const options = await figures.evaluateAll((list) => list.map((o) => o.getAttribute('aria-label') || ''));
      if (!options.length || options.some((o) => !o || o[0] !== o[0].toUpperCase())) bad('emblems', `${options}`);
      else ok(`emblems: with a name at ${at}`);
      await s.ctx.close();

      const es = await session(browser, { w, scheme, locale: 'es-ES', seed: adminSession() });
      await mockGithub(es.page, {});
      await go(es.page, REAL, '#/admin');
      await es.page.waitForSelector('.card-access');
      const card = es.page.locator('.card-access');
      await card.scrollIntoViewIfNeeded();
      if (w === 360 || w === 1280) await shot(es.page, `details-${w}-${scheme}-providers`);
      const off = await card.evaluate((el) => {
        const t = el.querySelector('.card-title').getBoundingClientRect();
        const b = el.querySelector('.card-actions').getBoundingClientRect();
        return [b.top >= t.bottom, b.right > el.getBoundingClientRect().right];
      });
      if (off[0] || off[1]) bad('sign-in card', `at ${at}: ${off}`);
      else ok(`sign-in card: one line at ${at}`);
      for (const e of [...s.errors, ...es.errors].filter(
        (e) => !/Refused to connect|auth\.example\.org|status of 404/.test(e),
      ))
        bad(`details ${at}`, e);
      await es.ctx.close();
    }
}

/** Invented names of an ordinary length: they must be read whole on a desktop. */
const FULL_NAMES = [
  'Maximiliana Echevarrieta',
  'Leopoldo Villamarín Soto',
  'Bernardina Quintanilla R',
  'Evaristo Montemayor Luna',
];

/** The sign-in of an instance with an example person, and full names in the people list, in Spanish. */
async function demoText(browser) {
  const notes = {
    public: 'La persona de ejemplo es ficticia; la administración muestra la actividad pública real del equipo.',
    mixed: 'La persona de ejemplo es ficticia; la administración muestra la actividad real del equipo.',
    demo: 'Datos ficticios. Eliges un rol, no una persona.',
  };
  for (const w of [1440, 1280, 360])
    for (const [kind, base, patch] of [
      ['public', REAL, { demoId: 'demo', publicData: true }],
      ['mixed', REAL, { demoId: 'demo' }],
      ['demo', DEMO, null],
    ]) {
      const s = await session(browser, { w, locale: 'es-ES' });
      const { page } = s;
      if (patch)
        await page.route('**/data/config.json', async (route) => {
          const res = await route.fetch();
          await route.fulfill({ response: res, json: { ...(await res.json()), ...patch } });
        });
      await go(page, base, '#/login');
      await page.waitForSelector('.login-demo');
      await page.waitForTimeout(600);
      if (kind === 'public') await shotFull(page, `demotext-${w}-signin`);
      const text = await page.locator('.login-card').innerText();
      if (!text.includes(notes[kind]) || (kind !== 'demo' && text.includes('datos ficticios')))
        bad('example text', `${kind} at ${w}px: ${text.replace(/\s+/g, ' ').slice(-260)}`);
      else ok(`example text: ${kind} at ${w}px`);
      await s.ctx.close();
    }
  for (const w of [1440, 1280, 1024, 360]) {
    const s = await session(browser, { w, locale: 'es-ES', seed: adminSession() });
    const { page } = s;
    await mockGithub(page, {});
    await page.route('**/data/index.json', async (route) => {
      const res = await route.fetch();
      const rows = await res.json();
      FULL_NAMES.forEach((name, i) => {
        rows[i] = { ...rows[i], name };
      });
      await route.fulfill({ response: res, json: rows });
    });
    await go(page, REAL, '#/admin/people');
    await page.waitForSelector('.dtable');
    await page.waitForTimeout(400);
    await shot(page, `demotext-${w}-people`);
    const read = () =>
      page.evaluate(() => ({
        cut: [...document.querySelectorAll('.dtable .person-name b')]
          .filter((b) => b.scrollWidth > b.clientWidth)
          .map((b) => b.textContent),
        untitled: [...document.querySelectorAll('.dtable .person-name b')].filter((b) => !b.title).length,
        over: Math.max(
          document.documentElement.scrollWidth - document.documentElement.clientWidth,
          document.querySelector('.dtable .tablewrap').scrollWidth -
            document.querySelector('.dtable .tablewrap').clientWidth,
        ),
        heads: [...document.querySelectorAll('.dtable thead th')]
          .map((h) => Math.round(h.getBoundingClientRect().left))
          .join(' '),
      }));
    const first = await read();
    if (first.over > 1) bad('long names', `at ${w}px there is sideways scroll: ${first.over}`);
    else ok(`long names: no scroll at ${w}px`);
    if (first.untitled || (w === 1440 && first.cut.length))
      bad('long names', `at ${w}px cut: ${first.cut.join(', ')}; without title ${first.untitled}`);
    else ok(`long names: ${w === 1440 ? 'whole' : 'with title'} at ${w}px`);
    if (w >= 1024) {
      await page.locator('.th-sort', { hasText: 'Persona' }).click();
      await page.waitForTimeout(150);
      const now = await read();
      if (now.heads !== first.heads || now.over > 1)
        bad('long names', `at ${w}px the columns move: ${first.heads} / ${now.heads}`);
      else ok(`long names: columns still at ${w}px`);
    }
    await s.ctx.close();
  }
}

/** The behaviour: use every control, do it and undo it. Runs at one width and one scheme. */
async function flows(browser, w = 1440) {
  console.log(`flows at ${w}px`);
  // ---- permissions
  {
    const s = await session(browser, { w });
    await go(s.page, DEMO, '#/demo/person');
    for (const h of [
      '#/admin',
      '#/admin/people',
      '#/admin/data',
      '#/admin/studio/new',
      '#/admin/signin',
      '#/admin/sync',
      '#/admin/changes',
    ]) {
      await s.page.evaluate((x) => {
        location.hash = x;
      }, h);
      await s.page.waitForTimeout(300);
      const hash = await s.page.evaluate(() => location.hash);
      const adm = await s.page.locator('.adm, [data-page-title]').count();
      if (!/^#\/home/.test(hash) || adm) bad('permissions', `the person saw ${h} (ended at ${hash})`);
    }
    ok('the person opens no administration page');
    await s.ctx.close();
  }
  // ---- demo: dual role and switcher
  {
    const s = await session(browser, { w });
    const { page } = s;
    await go(page, DEMO, '#/demo/admin');
    await page.waitForSelector('.adm');
    if (!/#\/admin$/.test(await page.evaluate(() => location.hash)))
      bad('dual role', 'the demo administrator does not reach the dashboard');
    const sw = page.locator('.topbar .btn-group button');
    if ((await sw.count()) !== 2) bad('dual role', 'the switcher is missing');
    else {
      await sw.nth(1).click();
      await page.waitForSelector('text=Demo', { timeout: 8000 }).catch(() => {});
      if (!/#\/home/.test(await page.evaluate(() => location.hash))) bad('dual role', 'does not switch to Mi Wrapped');
      await page.goto(`${DEMO}/`);
      await settle(page);
      await page.waitForTimeout(800);
      if (!/#\/home/.test(await page.evaluate(() => location.hash)))
        bad('dual role', `does not remember the last choice (${await page.evaluate(() => location.hash)})`);
      await page.locator('.topbar .btn-group button').nth(0).click();
      await page.waitForSelector('.adm');
      ok('the Administración / Mi Wrapped switcher remembers the choice');
    }
    await page.getByRole('link', { name: 'Watch my Wrapped' }).first().click();
    await page.waitForTimeout(500);
    if (!/#\/wrapped/.test(await page.evaluate(() => location.hash)))
      bad('dual role', 'the Tu Wrapped card does not open the Wrapped');
    await s.ctx.close();
  }
  // ---- demo: it saves as it goes, keeps a history in the tab and calls no service
  try {
    const s = await session(browser, { w });
    const { page } = s;
    const away = [];
    page.on('request', (r) => {
      if (!r.url().startsWith(DEMO) && !/^(data|blob):/.test(r.url())) away.push(r.url());
    });
    await go(page, DEMO, '#/demo/admin');
    await page.waitForSelector('.adm');
    await go(page, DEMO, '#/admin/settings');
    await page.getByLabel('Site name').waitFor();
    const before = await page.getByLabel('Site name').inputValue();
    await page.getByLabel('Site name').fill('Demo renamed');
    await page.getByLabel('Site name').press('Tab');
    await page.locator('.pending-pill', { hasText: 'Saved' }).waitFor({ timeout: 10000 });
    if (
      await page
        .locator('.topbar')
        .getByRole('button', { name: /^(Undo|Redo)$/ })
        .count()
    )
      bad('demo saving', 'undo and redo are offered where it saves');
    await go(page, DEMO, '#/admin/changes');
    await page.locator('.changes li').nth(1).waitFor();
    const saved = await page.locator('.changes li').count();
    await page.getByRole('button', { name: 'Restore' }).last().click();
    await page.waitForSelector('[role=alertdialog]');
    await page.getByRole('button', { name: 'Restore' }).last().click();
    await page.locator('.changes li').nth(saved).waitFor({ timeout: 10000 });
    await go(page, DEMO, '#/admin/settings');
    await page.getByLabel('Site name').waitFor();
    await page.waitForTimeout(300);
    const after = await page.getByLabel('Site name').inputValue();
    if (after !== before) bad('demo saving', `restoring leaves “${after}”, it was “${before}”`);
    else ok('demo: saves, lists the save and restores it');
    // once a change of the years is saved, no page speaks of it as pending
    await go(page, DEMO, '#/admin/years');
    await page.locator('.years-table .switch input').nth(1).click({ force: true });
    await page.locator('.pending-pill', { hasText: 'Saved' }).waitFor({ timeout: 10000 });
    for (const hash of ['#/admin/years', '#/admin/data', '#/admin']) {
      await go(page, DEMO, hash);
      await page.waitForTimeout(300);
      const said = (await page.locator('.adm').innerText()).match(/pending change|After these changes/i);
      if (said) bad('demo saving', `${hash} still says “${said[0]}” after saving`);
    }
    if (away.length) bad('demo saving', `calls outside the site: ${away.slice(0, 3).join(' ')}`);
    else ok('demo: calls no service');
    // The demonstration asks for data/credentials.json, which it does not publish (didactika/git-wrapped#92 removes the request).
    for (const e of s.errors.filter((e) => !/status of 404/.test(e))) bad('demo saving', e);
    await s.ctx.close();
  } catch (e) {
    bad('demo saving', String(e.message).replace(/\s+/g, ' ').slice(0, 300));
  }
  // ---- real instance, flows
  try {
    const api = {};
    const s = await session(browser, { w, seed: adminSession() });
    const { page } = s;
    await mockGithub(page, api);
    await go(page, REAL, '#/admin');
    await page.waitForSelector('.adm');
    const text = async () => await page.locator('.adm-main').innerText();
    if (!(await text()).includes('Hi, Ana')) bad('panel', 'does not greet');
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
        const d = document.querySelector('.modal');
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
    const card = (name) => page.locator('.rule').filter({ has: page.getByText(name, { exact: true }) });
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
      g.fillStyle = '#7048e8';
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#ffd43b';
      g.fillRect(16, 16, 32, 32);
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
    api.runs[0].status = 'in_progress';
    await page.waitForTimeout(5500);
    api.runs[0].status = 'completed';
    api.runs[0].conclusion = 'success';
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
    if (!api.calls.some((c) => /^PUT .*wrapped\.yml/.test(c)) || api.calls.some((c) => /merge/.test(c)))
      bad('changes', `unexpected calls:  ${api.calls.filter((c) => /PUT|POST/.test(c)).join(' | ')}`);
    else ok('changes: diff, validation and pull request');
    await page.getByRole('button', { name: 'Empty the changes' }).click();
    await page.waitForTimeout(300);
    if (!(await page.locator('text=No pending changes').count())) bad('changes', 'does not empty the changes');
    const errs = s.errors.filter(
      (e) => !/Refused to connect|auth\.example\.org|gitlab\.example\.com|git\.corp\.test|status of 404/.test(e),
    );
    for (const e of errs) bad('flows', e);
    await s.ctx.close();
  } catch (e) {
    bad('flows', String(e.message).replace(/\s+/g, ' ').slice(0, 300));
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
    bad('validation', String(e.message).replace(/\s+/g, ' ').slice(0, 300));
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    if (!ONLY || ONLY === 'flows') await flows(browser);
    if (!ONLY || ONLY === 'people')
      await peopleFlows(browser, 1440).catch((e) =>
        bad('people', String(e.message).replace(/\s+/g, ' ').slice(0, 300)),
      );
    if (!ONLY || ONLY === 'people')
      await demoText(browser).catch((e) => bad('example text', String(e.message).replace(/\s+/g, ' ').slice(0, 400)));
    if (!ONLY || ONLY === 'details')
      await details(browser).catch((e) => bad('details', String(e.message).slice(0, 300)));
    if (!ONLY || ONLY === 'people' || ONLY === 'finishing')
      await finishing(browser).catch((e) => bad('finishing', String(e.message).replace(/\s+/g, ' ').slice(0, 400)));
    if (!ONLY || ONLY === 'platforms') {
      for (const scheme of SCHEMES)
        for (const w of WIDTHS)
          await platforms(browser, w, scheme).catch((e) =>
            bad(`platforms ${w}-${scheme}`, String(e.message).replace(/\s+/g, ' ').slice(0, 300)),
          );
      await platforms(browser, 1440, 'light', 'es-ES').catch((e) =>
        bad('platforms es', String(e.message).slice(0, 300)),
      );
      await platforms(browser, 360, 'light', 'es-ES').catch((e) =>
        bad('platforms es 360', String(e.message).slice(0, 300)),
      );
    }
    if (!ONLY || ONLY === 'walk') {
      for (const mode of ['demo', 'real'])
        for (const scheme of SCHEMES)
          for (const w of WIDTHS) await walk(browser, mode, mode === 'demo' ? DEMO : REAL, w, scheme, 'en-US');
      await walk(browser, 'real', REAL, 1440, 'light', 'es-ES');
      await walk(browser, 'real', REAL, 360, 'light', 'es-ES');
    }
  } finally {
    await browser.close();
  }
  console.log(
    problems.length ? `\n${problems.length} problems:\n${problems.map((p) => '- ' + p).join('\n')}` : '\nno problems',
  );
  fs.writeFileSync(path.join(OUT, 'problems.txt'), problems.join('\n'));
  process.exit(problems.length ? 1 : 0);
})();
