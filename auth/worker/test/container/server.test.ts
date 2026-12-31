import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientIp } from '../../src/container/client-ip';
import { createAuthServer } from '../../src/container/create-server';
import { envFromProcess } from '../../src/container/env-from-process';
import { healthcheck } from '../../src/container/healthcheck';

const SITE = 'https://wrapped.example.org';
const servers: { close: () => void }[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

async function start(env: Record<string, string>, opts: Parameters<typeof createAuthServer>[1] = {}) {
  const server = createAuthServer({ ALLOWED_ORIGINS: SITE, ...env }, opts);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe('Node server', () => {
  it('answers /health with the security headers', async () => {
    const base = await start({});
    const r = await fetch(`${base}/health`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await healthcheck(Number(new URL(base).port))).toBe(true);
    expect(await healthcheck(1)).toBe(false);
  });
  it('applies CORS: accepts the allowed origin and rejects the rest', async () => {
    const base = await start({});
    const ok = await fetch(`${base}/key`, { method: 'OPTIONS', headers: { Origin: SITE } });
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-origin')).toBe(SITE);
    const bad = await fetch(`${base}/github/token`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
      body: '{}',
    });
    expect(bad.status).toBe(403);
  });
  it('hands out the key after verifying the user with the provider', async () => {
    const f = vi.fn(
      async () => new Response(JSON.stringify({ app: { client_id: 'Iv1' }, user: { login: 'Ana', id: 5 } })),
    );
    const base = await start(
      {
        GITHUB_CLIENT_ID: 'Iv1',
        GITHUB_CLIENT_SECRET: 's',
        ACCOUNTS: JSON.stringify({ 'github:ana': { file: 'f', key: 'k', admin: true, id: '5' } }),
      },
      { fetch: f as unknown as typeof fetch },
    );
    const r = await fetch(`${base}/key`, {
      method: 'POST',
      headers: { Origin: SITE, Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: '{"provider":"github"}',
    });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ file: 'f', key: 'k', admin: true });
  });
  it('rejects large bodies with 413 and limits the rate per address', async () => {
    const base = await start({ RATE_LIMIT_PER_MINUTE: '2' });
    const big = await fetch(`${base}/key`, { method: 'POST', headers: { Origin: SITE }, body: 'x'.repeat(20_000) });
    expect(big.status).toBe(413);
    const codes: number[] = [];
    for (let i = 0; i < 4; i++)
      codes.push((await fetch(`${base}/key`, { method: 'POST', headers: { Origin: SITE }, body: '{}' })).status);
    expect(codes).toEqual([401, 401, 429, 429]);
  });
  it('an unexpected failure answers 500 and leaves one line without tokens, headers or data', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const base = await start({});
    // A “Host” header that does not form a URL throws inside the server.
    const status = await new Promise<number>((resolve, reject) => {
      httpRequest(
        `${base}/key?code=secret-of-the-url`,
        { method: 'GET', headers: { Host: 'a b', Authorization: 'Bearer secret-of-the-token' } },
        (r) => {
          r.resume();
          resolve(r.statusCode as number);
        },
      )
        .on('error', reject)
        .end();
    });
    expect(status).toBe(500);
    expect(spy.mock.calls).toEqual([['internal error: GET /key TypeError']]);
    spy.mockRestore();
  });
  it('a failure in the revocation is logged with its route', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const base = await start({});
    const status = await new Promise<number>((resolve, reject) => {
      httpRequest(`${base}/github/revoke`, { method: 'GET', headers: { Host: 'a b' } }, (r) => {
        r.resume();
        resolve(r.statusCode as number);
      })
        .on('error', reject)
        .end();
    });
    expect(status).toBe(500);
    expect(spy.mock.calls).toEqual([['internal error: GET /github/revoke TypeError']]);
    spy.mockRestore();
  });
  it('envFromProcess reads secrets from files and files take precedence over the environment', () => {
    const files: Record<string, string> = { '/run/secrets/gh': 'sec-from-file\n', '/run/secrets/acc': '{"a":1}\n' };
    const env = envFromProcess(
      {
        ALLOWED_ORIGINS: SITE,
        GITHUB_CLIENT_SECRET: 'env',
        GITHUB_CLIENT_SECRET_FILE: '/run/secrets/gh',
        ACCOUNTS_FILE: '/run/secrets/acc',
        GITHUB_CLIENT_ID: 'Iv1',
      },
      (p) => files[p] as string,
    );
    expect(env).toMatchObject({
      ALLOWED_ORIGINS: SITE,
      GITHUB_CLIENT_SECRET: 'sec-from-file',
      ACCOUNTS: '{"a":1}',
      GITHUB_CLIENT_ID: 'Iv1',
    });
  });
  it('envFromProcess reads the parts of the accounts, from the environment or from files', () => {
    const env = envFromProcess(
      { ACCOUNTS_PARTS: '2', ACCOUNTS_1: '{"a":1}', ACCOUNTS_2_FILE: '/run/secrets/two', OTHER_1: 'x' },
      () => '{"b":2}\n',
    );
    expect(env).toMatchObject({ ACCOUNTS_PARTS: '2', ACCOUNTS_1: '{"a":1}', ACCOUNTS_2: '{"b":2}' });
    expect(env).not.toHaveProperty('OTHER_1');
  });
  it('clientIp uses the entry the trusted proxy added, not the client’s', () => {
    const req = (xff: string | undefined) =>
      ({ headers: xff ? { 'x-forwarded-for': xff } : {}, socket: { remoteAddress: '10.0.0.1' } }) as never;
    expect(clientIp(req('6.6.6.6, 9.9.9.9'), 0)).toBe('10.0.0.1');
    expect(clientIp(req('6.6.6.6, 9.9.9.9'), 1)).toBe('9.9.9.9');
    expect(clientIp(req('6.6.6.6, 8.8.8.8, 9.9.9.9'), 2)).toBe('8.8.8.8');
    expect(clientIp(req(undefined), 1)).toBe('10.0.0.1');
  });
});

describe('secrets from files', () => {
  const failing = (code: string) => () => {
    throw Object.assign(new Error('marker-credential-7f3a9c2e51'), { code });
  };
  it('one that does not exist or is empty keeps the variable; an unreadable one names only the variable', () => {
    for (const read of [failing('ENOENT'), () => '\n'])
      expect(
        envFromProcess({ GITHUB_CLIENT_SECRET: 'env', GITHUB_CLIENT_SECRET_FILE: '/x' }, read).GITHUB_CLIENT_SECRET,
      ).toBe('env');
    expect(() => envFromProcess({ GITHUB_CLIENT_SECRET_FILE: '/x' }, failing('EACCES'))).toThrow(
      /^The file named by GITHUB_CLIENT_SECRET_FILE cannot be read: check its permissions\.$/,
    );
  });
});
