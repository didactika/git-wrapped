/** A browser window with its errors collected, the session of an administrator and pending changes to start from. */
import type { Browser, BrowserContext, Page } from '../../utils/playwright.types.ts';

export interface SessionOptions {
  w: number;
  h?: number;
  scheme?: string;
  locale?: string;
  motion?: boolean;
  seed?: Record<string, string>;
}

export async function session(
  browser: Browser,
  o: SessionOptions,
): Promise<{ ctx: BrowserContext; page: Page; errors: string[] }> {
  const ctx = await browser.newContext({
    viewport: { width: o.w, height: o.h || Math.round(o.w * 0.62) < 700 ? 800 : Math.round(o.w * 0.62) },
    colorScheme: o.scheme || 'light',
    locale: o.locale || 'en-US',
    reducedMotion: o.motion ? 'no-preference' : 'reduce',
    deviceScaleFactor: 1,
    hasTouch: o.w < 800,
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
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

export const adminSession = (login = 'ana') => ({
  'gw:session': JSON.stringify({
    provider: 'github',
    login,
    name: 'Ana (demo)',
    token: 'ghs_faketoken',
    expiresAt: Date.now() + 8 * 3600e3,
    scope: '',
  }),
});
export const SEED_OPS = JSON.stringify([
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
