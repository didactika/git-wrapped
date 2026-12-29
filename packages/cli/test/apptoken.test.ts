import { generateKeyPairSync, createVerify } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { appCredentials, appJwt, installationAccess, installationToken } from '../src/apptoken';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const reply = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });

describe('token de instalación de la GitHub App', () => {
  it('firma un JWT RS256 válido de 9 minutos con el identificador de la App', () => {
    const now = Date.UTC(2026, 11, 28);
    const [h, b, s] = appJwt('12345', privateKey, now).split('.') as [string, string, string];
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'RS256', typ: 'JWT' });
    const claims = JSON.parse(Buffer.from(b, 'base64url').toString());
    expect(claims.iss).toBe('12345'); expect(claims.exp - claims.iat).toBe(540); expect(claims.iat).toBeLessThanOrEqual(now / 1000);
    expect(createVerify('RSA-SHA256').update(`${h}.${b}`).verify(publicKey, Buffer.from(s, 'base64url'))).toBe(true);
  });
  it('busca la instalación de la organización y pide el token', async () => {
    const f = vi.fn(async (url: string) => (url.endsWith('/orgs/acme/installation') ? reply({ id: 77 }) : reply({ token: 'ghs_x' }, 201)));
    const t = await installationToken({ appId: '1', privateKey }, 'acme', { fetch: f as unknown as typeof fetch });
    expect(t).toBe('ghs_x');
    expect(f.mock.calls.map((c) => c[0])).toEqual(['https://api.github.com/orgs/acme/installation', 'https://api.github.com/app/installations/77/access_tokens']);
  });
  it('si no es una organización, prueba con la cuenta de usuario', async () => {
    const f = vi.fn(async (url: string) => (url.includes('/orgs/') ? reply({}, 404) : url.endsWith('/installation') ? reply({ id: 5 }) : reply({ token: 'ghs_u' }, 201)));
    expect(await installationToken({ appId: '1', privateKey }, 'ana', { fetch: f as unknown as typeof fetch })).toBe('ghs_u');
  });
  it('con un identificador de instalación no busca nada y los errores no filtran la clave', async () => {
    const f = vi.fn(async () => reply({ token: 'ghs_i' }, 201));
    await installationToken({ appId: '1', privateKey, installationId: '9' }, 'acme', { fetch: f as unknown as typeof fetch });
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe('https://api.github.com/app/installations/9/access_tokens');
    const bad = vi.fn(async () => reply({ message: 'x' }, 401));
    await expect(installationToken({ appId: '1', privateKey, installationId: '9' }, 'acme', { fetch: bad as unknown as typeof fetch })).rejects.toThrow(/401.*instalada en «acme»/);
  });
  it('dice cuándo caduca el token y reintenta un fallo pasajero', async () => {
    let n = 0;
    const f = vi.fn(async () => (n++ ? reply({ token: 'ghs_t', expires_at: '2026-05-01T11:00:00Z' }, 201) : reply({}, 502)));
    const got = await installationAccess({ appId: '1', privateKey, installationId: '9' }, 'acme', { fetch: f as unknown as typeof fetch, sleep: async () => {} });
    expect(got).toEqual({ token: 'ghs_t', expiresAt: Date.parse('2026-05-01T11:00:00Z') });
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('lee las credenciales del entorno o de un archivo', () => {
    expect(appCredentials({})).toBeNull();
    expect(() => appCredentials({ GITHUB_APP_ID: '1' })).toThrow(/GITHUB_APP_PRIVATE_KEY/);
    expect(appCredentials({ GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: 'a\\nb', GITHUB_APP_INSTALLATION_ID: '3' })).toEqual({ appId: '1', privateKey: 'a\nb', installationId: '3' });
    const f = join(mkdtempSync(join(tmpdir(), 'gw-key-')), 'app.pem'); writeFileSync(f, privateKey);
    expect(appCredentials({ GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY_FILE: f })?.privateKey).toBe(privateKey);
  });
});

describe('integración con la compilación', () => {
  it('sin token ni App, el error lo explica; con App, la lectura usa el token de instalación', async () => {
    const { collectDataset } = await import('../src/pipeline');
    const { parseConfig } = await import('@git-wrapped/core');
    const cfg = parseConfig('sources:\n  - type: github\n    org: acme\n');
    await expect(collectDataset(cfg, {}, () => {})).rejects.toThrow(/GITHUB_APP_ID/);
    const calls: { url: string; auth: string | null }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url); calls.push({ url: u, auth: new Headers(init?.headers).get('Authorization') });
      if (u.endsWith('/orgs/acme/installation')) return reply({ id: 7 });
      if (u.endsWith('/access_tokens')) return reply({ token: 'ghs_app' }, 201);
      return reply([]);
    }) as typeof fetch;
    try {
      const d = await collectDataset(cfg, { GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: privateKey }, () => {});
      expect(d.events.size).toBe(0);
    } finally { globalThis.fetch = real; }
    const repoCall = calls.find((c) => c.url.includes('/orgs/acme/repos'));
    expect(repoCall?.auth).toMatch(/ghs_app/);
    // un token explícito tiene prioridad y no se consulta la App
    calls.length = 0;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => { calls.push({ url: String(url), auth: new Headers(init?.headers).get('Authorization') }); return reply([]); }) as typeof fetch;
    try { await collectDataset(cfg, { GITHUB_TOKEN: 'explicit', GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: privateKey }, () => {}); } finally { globalThis.fetch = real; }
    expect(calls.some((c) => c.url.includes('/installation'))).toBe(false);
  });
});

describe('compilación larga', () => {
  it('renueva el token sin escribirlo en el registro y lo apunta para buscarlo en el sitio', async () => {
    const { collectDataset } = await import('../src/pipeline');
    const { parseConfig } = await import('@git-wrapped/core');
    const lines: string[] = []; const minted = new Set<string>();
    let issued = 0; let rejected = false;
    const fake = (async (url: string) => {
      const u = String(url);
      if (u.endsWith('/installation')) return reply({ id: 7 });
      if (u.endsWith('/access_tokens')) return reply({ token: `ghs_secreto_numero_${++issued}_abcdefgh`, expires_at: new Date(Date.now() + 3_600_000).toISOString() }, 201);
      if (!rejected) { rejected = true; return reply({ message: 'Bad credentials' }, 401); }
      return reply([]);
    }) as typeof fetch;
    await collectDataset(parseConfig('sources:\n  - type: github\n    org: acme\n'), { GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: privateKey }, (l) => lines.push(l), new Date(), { fetch: fake, minted });
    expect(issued).toBe(2);
    expect(minted.size).toBe(2);
    expect(lines.join('\n')).toContain('renovado');
    expect(lines.join('\n')).not.toContain('ghs_');
  });
});
