// Prepares the test site of the administration from the built demo:
//   node scripts/e2e/fixture.mjs dist-demo dist-admin
// It is a “real” instance: with sign-in providers, administrators and the acme/wrapped repository. The data are still the synthetic ones of the demo.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [from = 'dist-demo', to = 'dist-admin'] = process.argv.slice(2);
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
const file = join(to, 'data', 'config.json');
const cfg = JSON.parse(readFileSync(file, 'utf8'));
Object.assign(cfg, {
  title: 'Acme Wrapped',
  demo: false,
  demoId: null,
  repository: 'acme/wrapped',
  workflow: 'wrapped.yml',
  admins: ['ana'],
  publishOn: '12-01',
  auth: {
    providers: [
      { type: 'github', label: 'GitHub', clientId: 'Iv1.test', proxy: 'https://auth.example.org', order: 0 },
      { type: 'gitlab', label: 'Acme GitLab', host: 'gitlab.example.com', clientId: 'gl-test', order: 1 },
    ],
    github: { clientId: 'Iv1.test', proxy: 'https://auth.example.org' },
    gitlab: [{ host: 'gitlab.example.com', clientId: 'gl-test' }],
  },
});
writeFileSync(file, JSON.stringify(cfg));
// The page may connect to the hosts of its providers, as the real build allows.
for (const name of ['index.html', '_headers']) {
  const p = join(to, name);
  let s = readFileSync(p, 'utf8');
  s = s.replace(
    "connect-src 'self' https://api.github.com",
    "connect-src 'self' https://api.github.com https://auth.example.org https://gitlab.example.com",
  );
  writeFileSync(p, s);
}
console.log(`test instance written to ${to}`);
