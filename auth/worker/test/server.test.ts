import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientIp, createAuthServer, envFromProcess, healthcheck } from '../src/server';

const SITE = 'https://wrapped.example.org';
const servers: { close: () => void }[] = [];
afterEach(() => { for (const s of servers.splice(0)) s.close(); });

async function start(env: Record<string, string>, opts: Parameters<typeof createAuthServer>[1] = {}) {
  const server = createAuthServer({ ALLOWED_ORIGINS: SITE, ...env }, opts);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe('servidor Node', () => {
  it('responde /health con las cabeceras de seguridad', async () => {
    const base = await start({});
    const r = await fetch(`${base}/health`);
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await healthcheck(Number(new URL(base).port))).toBe(true);
    expect(await healthcheck(1)).toBe(false);
  });
  it('aplica CORS: acepta el origen permitido y rechaza los demás', async () => {
    const base = await start({});
    const ok = await fetch(`${base}/key`, { method: 'OPTIONS', headers: { Origin: SITE } });
    expect(ok.status).toBe(204); expect(ok.headers.get('access-control-allow-origin')).toBe(SITE);
    const bad = await fetch(`${base}/github/token`, { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' });
    expect(bad.status).toBe(403);
  });
  it('entrega la clave tras verificar al usuario con el proveedor', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ app: { client_id: 'Iv1' }, user: { login: 'Ana', id: 5 } })));
    const base = await start({ GITHUB_CLIENT_ID: 'Iv1', GITHUB_CLIENT_SECRET: 's', ACCOUNTS: JSON.stringify({ 'github:ana': { file: 'f', key: 'k', admin: true, id: '5' } }) }, { fetch: f as unknown as typeof fetch });
    const r = await fetch(`${base}/key`, { method: 'POST', headers: { Origin: SITE, Authorization: 'Bearer t', 'Content-Type': 'application/json' }, body: '{"provider":"github"}' });
    expect(r.status).toBe(200); expect(await r.json()).toEqual({ file: 'f', key: 'k', admin: true });
  });
  it('rechaza cuerpos grandes con 413 y limita el ritmo por dirección', async () => {
    const base = await start({ RATE_LIMIT_PER_MINUTE: '2' });
    const big = await fetch(`${base}/key`, { method: 'POST', headers: { Origin: SITE }, body: 'x'.repeat(20_000) });
    expect(big.status).toBe(413);
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) codes.push((await fetch(`${base}/key`, { method: 'POST', headers: { Origin: SITE }, body: '{}' })).status);
    expect(codes).toEqual([401, 401, 429, 429]);
  });
  it('un fallo inesperado responde 500 y deja una línea sin tokens, cabeceras ni datos', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const base = await start({});
    // Una cabecera «Host» que no forma una URL provoca una excepción dentro del servidor.
    const status = await new Promise<number>((resolve, reject) => {
      httpRequest(`${base}/key?code=secreto-de-la-url`, { method: 'GET', headers: { Host: 'a b', Authorization: 'Bearer secreto-del-token' } }, (r) => { r.resume(); resolve(r.statusCode as number); }).on('error', reject).end();
    });
    expect(status).toBe(500);
    expect(spy.mock.calls).toEqual([['error interno: GET /key TypeError']]);
    spy.mockRestore();
  });
  it('un fallo en la revocación se registra con su ruta', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const base = await start({});
    const status = await new Promise<number>((resolve, reject) => {
      httpRequest(`${base}/github/revoke`, { method: 'GET', headers: { Host: 'a b' } }, (r) => { r.resume(); resolve(r.statusCode as number); }).on('error', reject).end();
    });
    expect(status).toBe(500);
    expect(spy.mock.calls).toEqual([['error interno: GET /github/revoke TypeError']]);
    spy.mockRestore();
  });
  it('envFromProcess lee secretos de archivos y los archivos mandan sobre el entorno', () => {
    const files: Record<string, string> = { '/run/secrets/gh': 'sec-from-file\n', '/run/secrets/acc': '{"a":1}\n' };
    const env = envFromProcess({ ALLOWED_ORIGINS: SITE, GITHUB_CLIENT_SECRET: 'env', GITHUB_CLIENT_SECRET_FILE: '/run/secrets/gh', ACCOUNTS_FILE: '/run/secrets/acc', GITHUB_CLIENT_ID: 'Iv1' }, (p) => files[p] as string);
    expect(env).toMatchObject({ ALLOWED_ORIGINS: SITE, GITHUB_CLIENT_SECRET: 'sec-from-file', ACCOUNTS: '{"a":1}', GITHUB_CLIENT_ID: 'Iv1' });
  });
  it('clientIp usa la entrada que añadió el proxy de confianza, no la del cliente', () => {
    const req = (xff: string | undefined) => ({ headers: xff ? { 'x-forwarded-for': xff } : {}, socket: { remoteAddress: '10.0.0.1' } }) as never;
    expect(clientIp(req('6.6.6.6, 9.9.9.9'), 0)).toBe('10.0.0.1');
    expect(clientIp(req('6.6.6.6, 9.9.9.9'), 1)).toBe('9.9.9.9');
    expect(clientIp(req('6.6.6.6, 8.8.8.8, 9.9.9.9'), 2)).toBe('8.8.8.8');
    expect(clientIp(req(undefined), 1)).toBe('10.0.0.1');
  });
});

describe('secretos por archivo', () => {
  const failing = (code: string) => () => { throw Object.assign(new Error('marker-credential-7f3a9c2e51'), { code }); };
  it('uno que no existe o está vacío deja la variable; uno ilegible nombra solo la variable', () => {
    for (const read of [failing('ENOENT'), () => '\n']) expect(envFromProcess({ GITHUB_CLIENT_SECRET: 'env', GITHUB_CLIENT_SECRET_FILE: '/x' }, read).GITHUB_CLIENT_SECRET).toBe('env');
    expect(() => envFromProcess({ GITHUB_CLIENT_SECRET_FILE: '/x' }, failing('EACCES'))).toThrow(/^No se puede leer el archivo que señala GITHUB_CLIENT_SECRET_FILE: comprueba sus permisos\.$/);
  });
});
