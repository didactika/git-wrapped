// Sign-in, personal link, reload and sign-out on an encrypted instance, with the real key service and fake providers. It builds
// the instance with made-up data, serves it on port 8090 and makes no request outside the machine.
//
//   npm ci && npm run build && npm ci --prefix auth/worker
//   NODE_PATH=scripts/e2e/node_modules node scripts/e2e/signin.ts
//
// Options: WIDTHS=1440,360  SCHEMES=light,dark  OUT=dist-tmp/signin
import { chromiumFromE2e } from '../utils/playwright.ts';
const chromium = chromiumFromE2e();
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { envSplit } from '../utils/args.ts';
import { ROOT } from '../utils/paths.ts';
import type { Route } from '../utils/playwright.types.ts';
import { startServer } from '../utils/server.ts';
import { serverUp } from '../utils/wait.ts';

/** What the fake providers have seen and what they answer. */
interface ProviderState {
  ghId: number;
  revoked: string[];
  key: number[];
  stray: string[];
  verifier?: string;
  challenge?: string | null;
}

/** What the browser keeps after signing in. */
interface Stored {
  session: string;
  local: string;
  keys: { extractable: boolean; type: string }[];
}

const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'dist-tmp/signin'));
const PORT = 8090;
const BASE = `http://localhost:${PORT}`;
const WIDTHS = envSplit('WIDTHS', '1440,1024,768,420,360').map(Number);
const SCHEMES = envSplit('SCHEMES', 'light,dark');
let failed = 0;
const check = (where: string, what: string, cond: unknown) => {
  if (!cond) failed++;
  console.log(`  ${cond ? '✓' : '✗'} ${where}: ${what}`);
};

/** An encrypted instance of a single person. The keys stay out of the folder of the screenshots. */
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-signin-'));
  const repo = path.join(dir, 'repo');
  const site = path.join(dir, 'site');
  const keys = path.join(dir, 'keys');
  fs.mkdirSync(repo);
  const git = (args: string[], env?: Record<string, string>) =>
    execFileSync('git', ['-C', repo, ...args], { env: { ...process.env, ...env } });
  git(['init', '-q', '-b', 'main']);
  for (let i = 1; i <= 6; i++) {
    fs.writeFileSync(path.join(repo, `f${i}.ts`), `export const a${i} = ${i};\n`);
    const date = `2026-0${i}-10T10:00:00+00:00`;
    git(['add', '-A']);
    git(['-c', 'user.name=Ana Example', '-c', 'user.email=ana@example.com', 'commit', '-q', '-m', `feat: part ${i}`], {
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    });
  }
  const config = path.join(dir, 'wrapped.yml');
  fs.writeFileSync(
    config,
    `title: Acme Wrapped
encrypt: true
period: { mode: calendar-year, year: 2026 }
people_mode: list
people:
  - id: ana
    name: Ana Example
    accounts: [{ platform: github, login: ana }, { platform: gitlab, host: gitlab.example.com, login: ana }]
    aliases: ["email:ana@example.com"]
admins: [ana]
auth:
  providers:
    - { type: github, client_id: Iv1.test, proxy: "https://auth.example.org" }
    - { type: gitlab, host: gitlab.example.com, client_id: gl-test, label: Acme GitLab }
  key_proxy: https://auth.example.org
sources:
  - type: git
    path: ${JSON.stringify(repo)}
`,
  );
  execFileSync(
    process.execPath,
    [
      '--import',
      pathToFileURL(path.join(import.meta.dirname, 'signin-preload.ts')).href,
      path.join(ROOT, 'packages/cli/dist/cli.js'),
      'build',
      '--config',
      config,
      '--out',
      site,
      '--keys-out',
      path.join(keys, 'keys.json'),
      '--require-master-key',
    ],
    { cwd: ROOT, env: { ...process.env, WRAPPED_MASTER_KEY: 'M'.repeat(43) }, stdio: 'inherit' },
  );
  const worker = path.join(dir, 'worker.mjs');
  createRequire(path.join(ROOT, 'auth/worker/package.json'))('esbuild').buildSync({
    entryPoints: [path.join(ROOT, 'auth/worker/src/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: worker,
    logLevel: 'warning',
  });
  const read = (name: string) => fs.readFileSync(path.join(keys, name), 'utf8');
  return { dir, site, worker, accounts: read('worker-accounts.json'), link: JSON.parse(read('keys.json')).people.ana };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { dir, site, worker, accounts, link } = fixture();
  const server = startServer(site, PORT);
  process.on('exit', () => {
    server.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await serverUp(BASE);
  const { handle } = await import(pathToFileURL(worker).href);
  const env = {
    ALLOWED_ORIGINS: BASE,
    GITHUB_CLIENT_ID: 'Iv1.test',
    GITHUB_CLIENT_SECRET: 'fake-secret',
    GITLAB_HOSTS: 'gitlab.example.com=gl-test',
    ACCOUNTS: accounts,
    RATE_LIMIT_PER_MINUTE: '0',
  };
  const browser = await chromium.launch();

  for (const w of WIDTHS)
    for (const scheme of SCHEMES) {
      const state: ProviderState = { ghId: 41, revoked: [], key: [], stray: [] };
      const reply = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s });
      /** What the key service gets from the providers. */
      const upstream = async (url: string, init: RequestInit = {}) => {
        if (url === 'https://github.com/login/oauth/access_token') {
          state.verifier = JSON.parse(init.body as string).code_verifier;
          return reply({ access_token: 'gho_fake' });
        }
        if (url.includes('/applications/Iv1.test/token')) {
          if (init.method === 'DELETE') {
            state.revoked.push('github');
            return new Response(null, { status: 204 });
          }
          return reply({ app: { client_id: 'Iv1.test' }, user: { login: 'ana', id: state.ghId } });
        }
        if (url.endsWith('/oauth/token/info')) return reply({ application: { uid: 'gl-test' } });
        if (url === 'https://gitlab.example.com/api/v4/user') return reply({ username: 'ana', id: 42 });
        return reply({}, 500);
      };
      const ctx = await browser.newContext({
        viewport: { width: w, height: w < 800 ? 800 : 900 },
        colorScheme: scheme,
        locale: 'en-US',
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(e.message));
      const cors = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': '*',
      };
      const json = (route: Route, body: unknown, status = 200) =>
        route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
      const authorize = (route: Route) => {
        const u = new URL(route.request().url());
        state.challenge = u.searchParams.get('code_challenge');
        return route.fulfill({
          status: 302,
          headers: { location: `${u.searchParams.get('redirect_uri')}?code=c1&state=${u.searchParams.get('state')}` },
        });
      };
      // The first route weighs the least: whatever is not faked is cut and written down.
      await ctx.route(
        (u) => u.origin !== BASE,
        (route) => {
          state.stray.push(route.request().url());
          return route.abort();
        },
      );
      await ctx.route('https://github.com/login/oauth/authorize**', authorize);
      await ctx.route('https://gitlab.example.com/**', (route) => {
        const u = new URL(route.request().url());
        if (u.pathname === '/oauth/authorize') return authorize(route);
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        if (u.pathname === '/oauth/token') return json(route, { access_token: 'glat_fake', expires_in: 7200 });
        if (u.pathname === '/oauth/revoke') {
          state.revoked.push('gitlab');
          return json(route, {});
        }
        return json(route, { username: 'ana', id: 42, name: 'Ana Example' });
      });
      await ctx.route('https://api.github.com/**', (route) =>
        route.request().method() === 'OPTIONS'
          ? route.fulfill({ status: 204, headers: cors })
          : json(route, { login: 'ana', id: state.ghId, name: state.ghId === 41 ? 'Ana Example' : 'Somebody Else' }),
      );
      await ctx.route('https://auth.example.org/**', async (route) => {
        const r = route.request();
        const headers = await r.allHeaders();
        const origin = headers.origin || BASE;
        const res = await handle(
          new Request(r.url(), {
            method: r.method(),
            headers: { ...headers, origin },
            body: r.postData() ?? undefined,
          }),
          env,
          { fetch: upstream },
        );
        if (r.url().endsWith('/key') && r.method() === 'POST') state.key.push(res.status);
        return route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() });
      });

      const at = `${w} ${scheme}`;
      const stored = (): Promise<Stored> =>
        page.evaluate(async () => {
          const keys = await new Promise<Stored['keys']>((done) => {
            const r = indexedDB.open('gw-keys', 1);
            r.onupgradeneeded = () => r.result.createObjectStore('keys');
            r.onsuccess = () => {
              const q = r.result.transaction('keys').objectStore('keys').getAll();
              q.onsuccess = () => {
                done(q.result.map((e) => ({ extractable: e.key.extractable, type: e.key.type })));
                r.result.close();
              };
            };
          });
          return { session: JSON.stringify({ ...sessionStorage }), local: JSON.stringify({ ...localStorage }), keys };
        });
      const signedIn = async () => {
        await page.getByRole('button', { name: 'Sign out' }).first().waitFor({ timeout: 15000 });
        await page.getByText('Ana Example').first().waitFor({ state: 'attached', timeout: 15000 });
        await page.waitForTimeout(600);
      };
      const isAdmin = async () => (await page.getByRole('button', { name: 'Administration', exact: true }).count()) > 0;
      const shot = async (name: string) => {
        await page.screenshot({ path: path.join(OUT, `${name}-${w}-${scheme}.png`) });
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        check(at, `${name}: no sideways scroll`, over <= 1);
      };
      const noKey = (s: Stored) => !s.session.includes(link.key) && !s.local.includes(link.key);
      const signOut = async () => {
        await page.getByRole('button', { name: 'Sign out' }).first().click();
        await page.getByRole('button', { name: /Continue with GitHub/ }).waitFor();
        await page.waitForTimeout(400);
        const s = await stored();
        check(
          at,
          'signing out leaves neither session nor key',
          !s.session.includes('gw:session') && s.keys.length === 0 && noKey(s),
        );
      };

      try {
        // GitHub
        await page.goto(`${BASE}/#/login`);
        await page.getByRole('button', { name: /Continue with GitHub/ }).waitFor();
        await shot('login');
        await page.getByRole('button', { name: /Continue with GitHub/ }).click();
        await signedIn();
        await shot('github');
        let s = await stored();
        check(at, 'GitHub: PKCE sent and exchanged', !!state.challenge && !!state.verifier);
        check(
          at,
          'GitHub: the session keeps the token, not the key',
          s.session.includes('gho_fake') && noKey(s) && s.local.indexOf('gho_') < 0,
        );
        check(
          at,
          'GitHub: the key in IndexedDB cannot be extracted',
          s.keys.length === 1 && s.keys[0].extractable === false,
        );
        check(at, 'GitHub: the account written in “admins” administers', await isAdmin());
        await page.reload();
        await signedIn();
        check(at, 'GitHub: a reload works without asking for the key again', state.key.length === 1);
        await signOut();
        check(at, 'GitHub: the service revokes the token', state.revoked.includes('github'));

        // GitLab
        await page.getByRole('button', { name: /Acme GitLab/ }).click();
        await signedIn();
        s = await stored();
        check(
          at,
          'GitLab: the token is dropped and revoked',
          !s.session.includes('glat_fake') && state.revoked.includes('gitlab') && noKey(s),
        );
        check(at, 'GitLab: the other account of the same person does not administer', !(await isAdmin()));
        await page.reload();
        await signedIn();
        check(at, 'GitLab: a reload works without a token', (await stored()).keys.length === 1);
        await signOut();

        // Personal link
        await page.goto(`${BASE}/#u=${link.file}&k=${link.key}`);
        await signedIn();
        s = await stored();
        check(
          at,
          'link: the key stays neither in the session nor in the address',
          noKey(s) && !page.url().includes(link.key) && s.keys.length === 1,
        );
        await page.reload();
        await signedIn();
        await shot('link');
        await signOut();

        // A user name that now belongs to somebody else
        state.ghId = 999;
        state.key.length = 0;
        await page.getByRole('button', { name: /Continue with GitHub/ }).click();
        await page.getByRole('button', { name: 'Sign out' }).first().waitFor({ timeout: 15000 });
        await page.waitForTimeout(800);
        s = await stored();
        check(
          at,
          'reused login: the service answers 404 and there is no key',
          state.key.join() === '404' &&
            s.keys.length === 0 &&
            /no access here/.test(await page.locator('body').innerText()),
        );
        await shot('recycled');

        const real = errors.filter((e) => !/status of 404/.test(e) && !/reading 'waiting'/.test(e)); // The second one comes from the service worker that the test blocks.
        check(at, `no console errors ${real.join(' | ')}`, real.length === 0);
        check(at, `no requests to other servers ${state.stray.join(' ')}`, state.stray.length === 0);
      } catch (e) {
        check(
          at,
          String((e as Error).message)
            .replace(/\s+/g, ' ')
            .slice(0, 300),
          false,
        );
        await page.screenshot({ path: path.join(OUT, `error-${w}-${scheme}.png`) }).catch(() => {});
      }
      await ctx.close();
    }
  await browser.close();
  console.log(failed ? `\n${failed} failed checks` : '\nno problems');
  process.exit(failed ? 1 : 0);
})();
