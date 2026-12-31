import { generateKeyPairSync, createVerify } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { appCredentials, appJwt, installationAccess, installationToken } from '../../src/access/app-token';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
const reply = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });

const ALL = { contents: 'read', pull_requests: 'read', issues: 'read', metadata: 'read' };

describe('GitHub App installation token', () => {
  it('signs a valid 9-minute RS256 JWT with the App identifier', () => {
    const now = Date.UTC(2026, 11, 28);
    const [h, b, s] = appJwt('12345', privateKey, now).split('.') as [string, string, string];
    expect(JSON.parse(Buffer.from(h, 'base64url').toString())).toEqual({ alg: 'RS256', typ: 'JWT' });
    const claims = JSON.parse(Buffer.from(b, 'base64url').toString());
    expect(claims.iss).toBe('12345');
    expect(claims.exp - claims.iat).toBe(540);
    expect(claims.iat).toBeLessThanOrEqual(now / 1000);
    expect(createVerify('RSA-SHA256').update(`${h}.${b}`).verify(publicKey, Buffer.from(s, 'base64url'))).toBe(true);
  });
  it('looks up the installation of the organisation and asks for the token', async () => {
    const f = vi.fn(async (url: string) =>
      url.endsWith('/orgs/acme/installation') ? reply({ id: 77, permissions: ALL }) : reply({ token: 'ghs_x' }, 201),
    );
    const t = await installationToken({ appId: '1', privateKey }, 'acme', { fetch: f as unknown as typeof fetch });
    expect(t).toBe('ghs_x');
    expect(f.mock.calls.map((c) => c[0])).toEqual([
      'https://api.github.com/orgs/acme/installation',
      'https://api.github.com/app/installations/77/access_tokens',
    ]);
  });
  it('if it is not an organisation, tries the user account', async () => {
    const f = vi.fn(async (url: string) =>
      url.includes('/orgs/')
        ? reply({}, 404)
        : url.endsWith('/installation')
          ? reply({ id: 5, permissions: ALL })
          : reply({ token: 'ghs_u' }, 201),
    );
    expect(await installationToken({ appId: '1', privateKey }, 'ana', { fetch: f as unknown as typeof fetch })).toBe(
      'ghs_u',
    );
  });
  it('with an installation identifier it looks up nothing and errors do not leak the key', async () => {
    const f = vi.fn(async (url: string) =>
      url.endsWith('/installations/9') ? reply({ id: 9, permissions: ALL }) : reply({ token: 'ghs_i' }, 201),
    );
    await installationToken({ appId: '1', privateKey, installationId: '9' }, 'acme', {
      fetch: f as unknown as typeof fetch,
    });
    expect(f.mock.calls.map((c) => c[0])).toEqual([
      'https://api.github.com/app/installations/9',
      'https://api.github.com/app/installations/9/access_tokens',
    ]);
    const bad = vi.fn(async () => reply({ message: 'x' }, 401));
    await expect(
      installationToken({ appId: '1', privateKey, installationId: '9' }, 'acme', {
        fetch: bad as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/401.*installed in “acme”/);
  });
  it('says when the token expires and retries a passing failure', async () => {
    let n = 0;
    const f = vi.fn(async (url: string) =>
      url.endsWith('/installations/9')
        ? reply({ id: 9, permissions: ALL })
        : n++
          ? reply({ token: 'ghs_t', expires_at: '2026-05-01T11:00:00Z' }, 201)
          : reply({}, 502),
    );
    const got = await installationAccess({ appId: '1', privateKey, installationId: '9' }, 'acme', {
      fetch: f as unknown as typeof fetch,
      sleep: async () => {},
    });
    expect(got).toEqual({ token: 'ghs_t', expiresAt: Date.parse('2026-05-01T11:00:00Z'), missing: [] });
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('reads the credentials from the environment or from a file', () => {
    expect(appCredentials({})).toBeNull();
    expect(() => appCredentials({ GITHUB_APP_ID: '1' })).toThrow(/GITHUB_APP_PRIVATE_KEY/);
    expect(
      appCredentials({ GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: 'a\\nb', GITHUB_APP_INSTALLATION_ID: '3' }),
    ).toEqual({ appId: '1', privateKey: 'a\nb', installationId: '3' });
    const f = join(mkdtempSync(join(tmpdir(), 'gw-key-')), 'app.pem');
    writeFileSync(f, privateKey);
    expect(appCredentials({ GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY_FILE: f })?.privateKey).toBe(privateKey);
  });
});

describe('integration with the build', () => {
  it('without token or App, the error explains it; with App, reading uses the installation token', async () => {
    const { collectDataset } = await import('../../src/pipeline');
    const { parseConfig } = await import('@git-wrapped/core');
    const cfg = parseConfig('sources:\n  - type: github\n    org: acme\n');
    await expect(collectDataset(cfg, {}, () => {})).rejects.toThrow(/GITHUB_APP_ID/);
    const calls: { url: string; auth: string | null }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      calls.push({ url: u, auth: new Headers(init?.headers).get('Authorization') });
      if (u.endsWith('/orgs/acme/installation')) return reply({ id: 7, permissions: ALL });
      if (u.endsWith('/access_tokens')) return reply({ token: 'ghs_app' }, 201);
      return reply([]);
    }) as typeof fetch;
    try {
      const d = await collectDataset(cfg, { GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: privateKey }, () => {});
      expect(d.events.size).toBe(0);
    } finally {
      globalThis.fetch = real;
    }
    const repoCall = calls.find((c) => c.url.includes('/orgs/acme/repos'));
    expect(repoCall?.auth).toMatch(/ghs_app/);
    // an explicit token takes precedence and the App is not asked
    calls.length = 0;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), auth: new Headers(init?.headers).get('Authorization') });
      return reply([]);
    }) as typeof fetch;
    try {
      await collectDataset(
        cfg,
        { GITHUB_TOKEN: 'explicit', GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: privateKey },
        () => {},
      );
    } finally {
      globalThis.fetch = real;
    }
    expect(calls.some((c) => c.url.includes('/installation'))).toBe(false);
  });
});

describe('long build', () => {
  it('renews the token without writing it to the log and notes it to search for it in the site', async () => {
    const { collectDataset } = await import('../../src/pipeline');
    const { parseConfig } = await import('@git-wrapped/core');
    const lines: string[] = [];
    const minted = new Set<string>();
    let issued = 0;
    let rejected = false;
    const fake = (async (url: string) => {
      const u = String(url);
      if (u.endsWith('/installation')) return reply({ id: 7, permissions: ALL });
      if (u.endsWith('/access_tokens'))
        return reply(
          {
            token: `ghs_secreto_numero_${++issued}_abcdefgh`,
            expires_at: new Date(Date.now() + 3_600_000).toISOString(),
          },
          201,
        );
      if (!rejected) {
        rejected = true;
        return reply({ message: 'Bad credentials' }, 401);
      }
      return reply([]);
    }) as typeof fetch;
    await collectDataset(
      parseConfig('sources:\n  - type: github\n    org: acme\n'),
      { GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: privateKey },
      (l) => lines.push(l),
      new Date(),
      { fetch: fake, minted },
    );
    expect(issued).toBe(2);
    expect(minted.size).toBe(2);
    expect(lines.join('\n')).toContain('renewed');
    expect(lines.join('\n')).not.toContain('ghs_');
  });
});

describe('permissions of the App token', () => {
  /** An installation with those permissions; returns what is asked for when creating the token. */
  const app = (permissions: Record<string, string>) => {
    const asked: unknown[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      if (url.endsWith('/installation')) return reply({ id: 7, permissions });
      if (url.endsWith('/access_tokens')) {
        asked.push(JSON.parse(String(init?.body)));
        return reply({ token: 'ghs_p' }, 201);
      }
      return reply([]);
    }) as typeof fetch;
    return { asked, f };
  };
  it('of an App with write and more permissions it asks only read access to what it uses', async () => {
    const { asked, f } = app({
      contents: 'write',
      pull_requests: 'write',
      issues: 'write',
      metadata: 'read',
      administration: 'write',
      members: 'read',
    });
    await installationToken({ appId: '1', privateKey }, 'acme', { fetch: f });
    expect(asked).toEqual([
      { permissions: { contents: 'read', pull_requests: 'read', issues: 'read', metadata: 'read' } },
    ]);
  });
  it('without “issues” it warns in the log and goes on', async () => {
    const { collectDataset } = await import('../../src/pipeline');
    const { parseConfig } = await import('@git-wrapped/core');
    const { asked, f } = app({ contents: 'read', pull_requests: 'read', metadata: 'read' });
    const lines: string[] = [];
    await collectDataset(
      parseConfig('sources:\n  - type: github\n    org: acme\n'),
      { GITHUB_APP_ID: '1', GITHUB_APP_PRIVATE_KEY: privateKey },
      (l) => lines.push(l),
      new Date(),
      { fetch: f },
    );
    expect(asked).toEqual([{ permissions: { contents: 'read', pull_requests: 'read', metadata: 'read' } }]);
    expect(lines.filter((l) => l.includes('permission'))).toEqual([
      expect.stringMatching(/“acme” lacks the read permission for “issues”:/),
    ]);
  });
  it('without “contents” it fails and says which permission to grant, without asking for the token', async () => {
    const { asked, f } = app({ issues: 'read', metadata: 'read' });
    await expect(installationToken({ appId: '1', privateKey }, 'acme', { fetch: f })).rejects.toThrow(
      /“acme” lacks the repository permission “Contents”/,
    );
    expect(asked).toEqual([]);
  });
});
