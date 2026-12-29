/** Las credenciales: de dónde se leen, qué se dice de ellas y que su valor no sale por ninguna parte. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CredentialFileError, credentialValue, deploymentOf, parseConfig, redact, secretsFromEnv, type CredentialReport } from '@git-wrapped/core';
import { noteExpiry, readSecretFile, sourceStatuses } from '../src/credentials';
import { buildFromConfig } from '../src/pipeline';

const now = new Date('2026-12-28T10:00:00Z');
const tmp = () => mkdtempSync(join(tmpdir(), 'gw-cred-'));
/** Sin forma de token conocido: si no sale es porque se trata como secreto, no porque un patrón lo reconozca. */
const MARKER = 'marker-credential-7f3a9c2e51';
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const YAML = 'timezone: UTC\nperiod: { year: 2026 }\nsources:\n  - type: gitea\n    host: git.example.com\n    owners: [acme]\n    token_env: ACME_TOKEN\n';

function setup(yaml = YAML): { dir: string; cfg: string; out: string; status: string } {
  const dir = tmp(); const cfg = join(dir, 'wrapped.yml'); writeFileSync(cfg, yaml);
  mkdirSync(join(dir, 'published', 'data'), { recursive: true });
  return { dir, cfg, out: join(dir, 'site'), status: join(dir, 'published', 'data', 'credentials.json') };
}
const report = (path: string): CredentialReport => JSON.parse(readFileSync(path, 'utf8')) as CredentialReport;
const everyFile = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? everyFile(p) : [readFileSync(p, 'utf8')]; });
async function withFetch<T>(fake: (url: string) => Response, run: () => Promise<T>): Promise<T> {
  const real = globalThis.fetch;
  globalThis.fetch = (async (u: string) => fake(String(u))) as typeof fetch;
  try { return await run(); } finally { globalThis.fetch = real; }
}

describe('NOMBRE y NOMBRE_FILE', () => {
  const dir = tmp(); const file = join(dir, 'token'); writeFileSync(file, 'from-file\r\n');
  const empty = join(dir, 'empty'); writeFileSync(empty, '\n');
  it('el archivo tiene prioridad y no arrastra el salto de línea', () => {
    expect(credentialValue({ X: 'direct', X_FILE: file }, 'X', readSecretFile)).toBe('from-file');
  });
  it('un archivo vacío o que no existe no cuenta', () => {
    for (const f of [empty, join(dir, 'missing')]) {
      expect(credentialValue({ X: 'direct', X_FILE: f }, 'X', readSecretFile)).toBe('direct');
      expect(credentialValue({ X_FILE: f }, 'X', readSecretFile)).toBeUndefined();
    }
  });
  it('un archivo ilegible es un error que nombra la variable y nada más', () => {
    const read = () => { throw Object.assign(new Error(`EACCES: ${MARKER}`), { code: 'EACCES' }); };
    expect(() => credentialValue({ X: 'direct', X_FILE: '/run/x' }, 'X', read)).toThrow(CredentialFileError);
    expect(() => credentialValue({ X_FILE: '/run/x' }, 'X', read)).toThrow(/^No se puede leer el archivo que señala X_FILE: comprueba sus permisos\.$/);
  });
});

describe('despliegue', () => {
  it('lo dice GW_DEPLOYMENT o se reconoce; nada más sale del entorno', () => {
    expect(deploymentOf({ GW_DEPLOYMENT: 'compose', GITHUB_ACTIONS: 'true' })).toBe('compose');
    expect(deploymentOf({ GITHUB_ACTIONS: 'true' })).toBe('github-actions');
    expect(deploymentOf({ GITLAB_CI: 'true' })).toBe('gitlab-ci');
    expect(deploymentOf({ KUBERNETES_SERVICE_HOST: '10.0.0.1' })).toBe('kubernetes');
    expect(deploymentOf({ GW_DEPLOYMENT: MARKER })).toBe('manual');
  });
});

describe('estado de las credenciales', () => {
  const site = (url: string) => (url.includes('/orgs/') ? reply([]) : reply([]));

  it('presente: se publica con la compilación, con la palabra del despliegue y sin el valor', async () => {
    const { dir, cfg, out } = setup();
    const token = join(dir, 'token'); writeFileSync(token, `${MARKER}\n`);
    const logs: string[] = [];
    await withFetch(site, () => buildFromConfig(cfg, { out, now, env: { ACME_TOKEN_FILE: token, GW_DEPLOYMENT: 'compose' }, log: (m) => logs.push(m) }));
    expect(report(join(out, 'data/credentials.json')).sources).toEqual([{ source: 0, type: 'gitea', label: 'git.example.com', credentials: [{ field: 'token_env', name: 'ACME_TOKEN', state: 'present' }] }]);
    expect(JSON.parse(readFileSync(join(out, 'data/config.json'), 'utf8')).deployment).toBe('compose');
    expect([...logs, ...everyFile(out)].join('\n')).not.toContain(MARKER);
  });

  it('falta: la compilación se detiene y el informe queda en el sitio que sigue publicado', async () => {
    const { cfg, out, status } = setup();
    await expect(withFetch(site, () => buildFromConfig(cfg, { out, now, env: {}, statusFile: status, log: () => {} }))).rejects.toThrow(/ACME_TOKEN/);
    expect(report(status).sources[0]!.credentials).toEqual([{ field: 'token_env', name: 'ACME_TOKEN', state: 'missing' }]);
    expect(existsSync(out)).toBe(false);
  });

  it('rechazada: ni el informe ni el registro ni el error que se imprime llevan el valor, aunque el servidor lo devuelva', async () => {
    const { cfg, out, status } = setup();
    const env = { ACME_TOKEN: MARKER };
    const logs: string[] = [];
    const error = await withFetch(() => reply({ message: `bad token ${MARKER}` }, 401), () => buildFromConfig(cfg, { out, now, env, statusFile: status, log: (m) => logs.push(m) })).catch((e: Error) => e);
    expect(report(status).sources[0]!.credentials[0]!.state).toBe('rejected');
    // Así imprime la línea de órdenes los errores.
    const printed = redact((error as Error).message, secretsFromEnv(env, ['ACME_TOKEN']));
    expect([...logs, printed, readFileSync(status, 'utf8')].join('\n')).not.toContain(MARKER);
  });

  it('un archivo ilegible detiene la compilación sin mostrar su contenido', async () => {
    const { dir, cfg, out, status } = setup();
    await expect(buildFromConfig(cfg, { out, now, env: { ACME_TOKEN_FILE: dir }, statusFile: status, log: () => {} })).rejects.toThrow(/ACME_TOKEN_FILE/);
    expect(report(status).sources[0]!.credentials[0]!.state).toBe('missing');
  });

  it('un sitio cifrado no nombra las organizaciones', () => {
    const cfg = parseConfig(`encrypt: true\n${YAML}`);
    expect(sourceStatuses(cfg, {})[0]).not.toHaveProperty('label');
  });

  it('avisa de la caducidad que dice el proveedor', async () => {
    const { cfg, out } = setup('timezone: UTC\nperiod: { year: 2026 }\nsources:\n  - type: github\n    org: acme\n');
    const fake = (url: string) => (url.includes('/graphql') ? reply({ data: {} }) : reply([], 200, { 'github-authentication-token-expiration': '2027-01-03 10:00:00 UTC' }));
    await withFetch(fake, () => buildFromConfig(cfg, { out, now, env: { GITHUB_TOKEN: MARKER }, log: () => {} }));
    expect(report(join(out, 'data/credentials.json')).sources[0]!.credentials[0]).toMatchObject({ state: 'expiring', expires: '2027-01-03' });
    const far = sourceStatuses(parseConfig(YAML), { ACME_TOKEN: MARKER })[0]!;
    noteExpiry(far, '2027-06-01', now);
    expect(far.credentials[0]).toMatchObject({ state: 'present', expires: '2027-06-01' });
  });

  it('con la GitHub App y sin token, la fuente lo dice', () => {
    const cfg = parseConfig('sources:\n  - type: github\n    org: acme\n');
    expect(sourceStatuses(cfg, { GITHUB_APP_ID: '1' })[0]!.credentials[0]!.state).toBe('app');
  });
});
