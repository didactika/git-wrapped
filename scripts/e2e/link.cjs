// Browser check of a personal link without the administrator role that then asks for the administration: it is sent to the home
// of the person at once when the data is quick and also when the Wrapped itself takes long to arrive. It builds its own small
// encrypted site from the demonstration one.
//
//   docker run --rm -v "<repo>:/w" -v wrapped-pw:/pw -w /w mcr.microsoft.com/playwright:v1.49.1-jammy \
//     sh scripts/e2e/run.sh scripts/e2e/link.cjs
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { createCipheriv, randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 8092;
const BASE = `http://localhost:${PORT}/`;
const FILE = '0123456789abcdef';
const SLOW_MS = 8000;

const site = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-link-'));
fs.cpSync('dist-demo', site, { recursive: true });
const demo = JSON.parse(fs.readFileSync(path.join(site, 'data/people/demo.json'), 'utf8'));
const config = JSON.parse(fs.readFileSync(path.join(site, 'data/config.json'), 'utf8'));
fs.writeFileSync(
  path.join(site, 'data/config.json'),
  JSON.stringify({ ...config, demo: false, demoId: null, encrypted: true, admins: [] }),
);
const key = randomBytes(32);
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
cipher.setAAD(Buffer.from(`git-wrapped/enc/2/${FILE}`));
const body = Buffer.concat([cipher.update(JSON.stringify(demo)), cipher.final()]);
fs.writeFileSync(
  path.join(site, `data/people/${FILE}.enc`),
  Buffer.concat([Buffer.from([2]), iv, body, cipher.getAuthTag()]).toString('base64url'),
);

let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`);
  if (!ok) failed++;
};

(async () => {
  const server = spawn(process.execPath, ['scripts/dev/serve.mjs', site, String(PORT)], { stdio: 'ignore' });
  for (
    const end = Date.now() + 30_000;
    !(await fetch(BASE).then(
      (r) => r.ok,
      () => false,
    ));
    await new Promise((r) => setTimeout(r, 100))
  )
    if (Date.now() > end) throw new Error(`nothing answers at ${BASE}`);
  const browser = await chromium.launch();
  try {
    for (const [name, slow] of [
      ['quick data', false],
      ['the second read of the file takes long', true],
    ]) {
      const page = await browser.newPage({ locale: 'en-US' });
      const errors = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(() => {
        delete Navigator.prototype.serviceWorker;
      });
      // The link reads the file once to open it and the home reads it again.
      let reads = 0;
      await page.route(`**/data/people/${FILE}.enc`, async (route) => {
        if (++reads > 1 && slow) await new Promise((r) => setTimeout(r, SLOW_MS));
        await route.continue();
      });
      await page.goto(`${BASE}#u=${FILE}&k=${key.toString('base64url')}`);
      await page.waitForURL(/#\/home/);
      await page.evaluate(() => {
        location.hash = '#/admin/people';
      });
      await page.waitForTimeout(1500);
      check(`${name}: sent to the home`, page.url().endsWith('#/home'), page.url().replace(BASE, ''));
      check(`${name}: no console error`, !errors.length, errors.join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
    server.kill();
    fs.rmSync(site, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
})();
