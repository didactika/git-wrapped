/** Las credenciales: de dónde se leen, qué se dice de ellas y que su valor no sale por ninguna parte. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CredentialFileError, credentialValue, decryptJSON, deploymentOf, parseConfig, redact, secretsFromEnv, type CredentialReport } from '@git-wrapped/core';
import { noteExpiry, readSecretFile, secretValues, sourceStatuses } from '../src/credentials';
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
  it('el error del archivo ilegible tiene código y texto en las dos lenguas', () => {
    const error = new CredentialFileError('ACME_TOKEN');
    expect(error).toMatchObject({ code: 'credential.unreadable', params: { variable: 'ACME_TOKEN' } });
    expect(error.text('es')).toMatch(/No se puede leer el archivo que señala ACME_TOKEN_FILE/);
    expect(error.text('en')).toBe('The file named by ACME_TOKEN_FILE cannot be read: check its permissions.');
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

  it('el token que la Action hace con la App se cuenta como de la App', () => {
    const cfg = parseConfig('sources:\n  - type: github\n    org: acme\n');
    expect(sourceStatuses(cfg, { GITHUB_TOKEN: MARKER, GW_APP_TOKEN: MARKER })[0]!.credentials[0]!.state).toBe('app');
    expect(sourceStatuses(cfg, { GITHUB_TOKEN: MARKER, GW_APP_TOKEN: '' })[0]!.credentials[0]!.state).toBe('present');
  });

  it('con la GitHub App y sin token, la fuente lo dice', () => {
    const cfg = parseConfig('sources:\n  - type: github\n    org: acme\n');
    expect(sourceStatuses(cfg, { GITHUB_APP_ID: '1' })[0]!.credentials[0]!.state).toBe('app');
  });
});

describe('mensajes', () => {
  it('tampoco repiten lo de la base de datos ni la clave de la App, lleguen por variable o por archivo', () => {
    const dir = tmp();
    const file = (name: string, value: string) => { const p = join(dir, name); writeFileSync(p, `${value}\n`); return p; };
    const env = {
      DB_URL_FILE: file('url', `postgresql://reader:url%40${MARKER}@db.example.com/wrapped`), DB_PASSWORD_FILE: file('password', `password-${MARKER}`),
      DB_USER: `user-${MARKER}`, GITHUB_APP_PRIVATE_KEY_FILE: file('key', `key-${MARKER}`), ACME_TOKEN_FILE: file('token', `token-${MARKER}`),
    };
    const cfg = parseConfig(`${YAML}analytics:\n  instance: acme\n  url_env: DB_URL\n  user_env: DB_USER\n  password_env: DB_PASSWORD\n`);
    const message = [env.DB_USER, `url@${MARKER}`, `url%40${MARKER}`, `password-${MARKER}`, `key-${MARKER}`, `token-${MARKER}`].join(' | ');
    expect(redact(message, secretValues(cfg, env))).not.toContain(MARKER);
  });
});

describe('instancia cifrada', () => {
  const MASTER = 'm'.repeat(43);
  const ENCRYPTED = `encrypt: true\npeople_mode: list\n${YAML}people:\n  - { id: ana, name: Ana, accounts: [{ platform: gitea, host: git.example.com, login: ana, id: "7" }] }\n  - { id: bea, name: Bea, accounts: [{ platform: gitea, host: git.example.com, login: bea, id: "8" }] }\nadmins: [git.example.com/ana]\n`;
  const date = '2026-03-02T10:00:00Z';
  const commit = (login: string) => ({ sha: login.repeat(14).slice(0, 40), commit: { message: 'feat: x', author: { name: login, email: `${login}@example.com`, date }, committer: { date } }, author: { login }, stats: { additions: 1, deletions: 0 }, files: [{ filename: 'a.ts' }] });
  const gitea = (url: string) => (url.includes('/orgs/') ? reply([{ name: 'app', full_name: 'acme/app', owner: { login: 'acme' }, private: false, archived: false, fork: false, has_issues: false, has_pull_requests: false }])
    : url.includes('/commits') ? reply([commit('ana'), commit('bea')]) : reply([]));

  async function built() {
    const s = setup(ENCRYPTED);
    const keysOut = join(s.dir, 'keys', 'keys.json');
    const published = join(s.dir, 'published');
    await withFetch(gitea, () => buildFromConfig(s.cfg, { out: published, now, keysOut, env: { ACME_TOKEN: MARKER, WRAPPED_MASTER_KEY: MASTER }, log: () => {} }));
    const keys = (JSON.parse(readFileSync(keysOut, 'utf8')) as { people: Record<string, { file: string; key: string }> }).people;
    const read = async (who: { file: string; key: string }, of = who.file) => decryptJSON<CredentialReport>(readFileSync(join(published, 'data/admin', `${of}.enc`), 'utf8'), who.key, `admin/${of}`);
    return { ...s, keysOut, published, keys, read };
  }

  it('no publica el informe en claro: solo quien administra puede abrirlo', async () => {
    const { published, keys, read } = await built();
    expect(existsSync(join(published, 'data/credentials.json'))).toBe(false);
    expect(readdirSync(join(published, 'data/admin'))).toEqual([`${keys.ana!.file}.enc`]);
    expect((await read(keys.ana!)).sources[0]!.credentials[0]).toMatchObject({ name: 'ACME_TOKEN', state: 'present' });
    await expect(read(keys.bea!, keys.ana!.file)).rejects.toThrow();
    expect(everyFile(published).join('\n')).not.toContain('ACME_TOKEN');
  });

  it('el rol es de la cuenta escrita en admins: solo se cifra una copia para el Wrapped que abre esa cuenta', async () => {
    // Bea tiene dos cuentas y «admins» nombra la de un servidor en el que no está Ana: la otra cuenta de Bea no da el rol a nadie más.
    const yaml = ENCRYPTED.replace('accounts: [{ platform: gitea, host: git.example.com, login: bea, id: "8" }]', 'accounts: [{ platform: gitea, host: git.example.com, login: bea, id: "8" }, { platform: gitlab, host: gitlab.com, login: bea, id: "9" }]')
      .replace('admins: [git.example.com/ana]', 'admins: [gitlab.com/bea]');
    const s = setup(yaml);
    const keysOut = join(s.dir, 'keys', 'keys.json');
    const published = join(s.dir, 'published');
    await withFetch(gitea, () => buildFromConfig(s.cfg, { out: published, now, keysOut, env: { ACME_TOKEN: MARKER, WRAPPED_MASTER_KEY: MASTER }, log: () => {} }));
    const { people } = JSON.parse(readFileSync(keysOut, 'utf8')) as { people: Record<string, { file: string }> };
    const map = JSON.parse(readFileSync(join(s.dir, 'keys', 'worker-accounts.json'), 'utf8')) as Record<string, { file?: string; admin: boolean }>;
    expect(map['gitea:git.example.com:bea']).toMatchObject({ file: people.bea!.file, admin: false });
    expect(map['gitlab:gitlab.com:bea']).toMatchObject({ file: people.bea!.file, admin: true });
    expect(readdirSync(join(published, 'data/admin'))).toEqual([`${people.bea!.file}.enc`]);
  });

  it('una compilación fallida rehace la copia cifrada; sin la clave maestra no escribe nada', async () => {
    const { cfg, out, published, keysOut, keys, read } = await built();
    const statusFile = join(published, 'data/credentials.json');
    const file = join(published, 'data/admin', `${keys.ana!.file}.enc`);
    const before = readFileSync(file, 'utf8');
    await expect(buildFromConfig(cfg, { out, now, keysOut, statusFile, env: {}, requireMasterKey: true, log: () => {} })).rejects.toThrow(/WRAPPED_MASTER_KEY/);
    await expect(withFetch(gitea, () => buildFromConfig(cfg, { out, now, keysOut, statusFile, env: {}, log: () => {} }))).rejects.toThrow(/ACME_TOKEN/);
    expect(readFileSync(file, 'utf8')).toBe(before);
    await expect(withFetch(gitea, () => buildFromConfig(cfg, { out, now, keysOut, statusFile, env: { WRAPPED_MASTER_KEY: MASTER }, log: () => {} }))).rejects.toThrow(/ACME_TOKEN/);
    expect((await read(keys.ana!)).sources[0]!.credentials[0]!.state).toBe('missing');
    expect(existsSync(statusFile)).toBe(false);
  });
});
