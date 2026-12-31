import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { checkConfig, parseConfig, resolveProviders } from '../../src';

const PROXY = 'https://wrapped-auth.example.workers.dev';

describe('sign-in configuration', () => {
  it('by default there is no sign-in and no administrators', () => {
    const c = parseConfig('title: X\n');
    expect(c.auth).toEqual({ providers: [], gitlab: [] });
    expect(resolveProviders(c.auth)).toEqual([]);
    expect(c.admins).toEqual([]);
  });
  it('reads the short forms, the key service and the administrators', () => {
    const c = parseConfig(`auth:
  github: { client_id: Iv1.abc, proxy: ${PROXY}/ }
  gitlab: [{ host: GitLab.Example.com, client_id: xyz }]
  key_proxy: ${PROXY}
admins: [hector-ae21, e2rd0]
`);
    expect(resolveProviders(c.auth)).toEqual([
      { type: 'github', label: 'GitHub', clientId: 'Iv1.abc', proxy: PROXY, order: 0 },
      { type: 'gitlab', label: 'gitlab.example.com', host: 'gitlab.example.com', clientId: 'xyz', order: 1 },
    ]);
    expect(c.auth.key_proxy).toBe(PROXY);
    expect(c.admins).toEqual(['hector-ae21', 'e2rd0']);
  });
  it('providers[]: label, order, visibility and self-hosted GitLab', () => {
    const c = parseConfig(`auth:
  providers:
    - { type: gitlab, host: https://git.intranet.example/, client_id: a, label: Intranet, order: 5 }
    - { type: github, client_id: b, proxy: ${PROXY}, order: 1 }
    - { type: gitlab, client_id: c, visible: false }
    - { type: gitlab, client_id: d }
`);
    expect(resolveProviders(c.auth)).toEqual([
      { type: 'github', label: 'GitHub', clientId: 'b', proxy: PROXY, order: 1 },
      { type: 'gitlab', label: 'gitlab.com', host: 'gitlab.com', clientId: 'd', order: 3 },
      { type: 'gitlab', label: 'Intranet', host: 'git.intranet.example', clientId: 'a', order: 5 },
    ]);
  });
  const fails = (yaml: string, text: RegExp) => expect(() => parseConfig(yaml)).toThrow(text);
  it('rejects invalid values with messages that name the field', () => {
    fails('auth:\n  github: { client_id: a }\n', /auth\.github\.proxy/);
    fails('auth:\n  github: { client_id: a, proxy: not-a-url }\n', /auth\.github\.proxy: must be a full URL/);
    fails('auth:\n  key_proxy: ftp://x.org\n', /auth\.key_proxy/);
    fails('auth:\n  gitlab: [{ host: a.b }]\n', /auth\.gitlab\.0\.client_id/);
    fails('admins: [""]\n', /admins\.0/);
    fails(
      'auth:\n  providers: [{ type: svn, client_id: a }]\n',
      /auth\.providers\.0\.type: must be one of: github, gitlab/,
    );
    fails(
      'auth:\n  providers: [{ type: github, client_id: a }]\n',
      /auth\.providers\.0\.proxy: is required with GitHub/,
    );
    fails(
      `auth:\n  providers: [{ type: github, client_id: a, proxy: ${PROXY}, host: x.y }]\n`,
      /auth\.providers\.0\.host/,
    );
    fails(
      `auth:\n  providers: [{ type: gitlab, client_id: a, proxy: ${PROXY} }]\n`,
      /auth\.providers\.0\.proxy: GitLab uses PKCE/,
    );
    fails('auth:\n  providers: [{ type: gitlab, client_id: a, host: "not valid/x" }]\n', /auth\.providers\.0\.host/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: "" }]\n', /auth\.providers\.0\.client_id/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: a, order: 1.5 }]\n', /auth\.providers\.0\.order/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: a, secret: s }]\n', /auth\.providers\.0/);
    fails('auth:\n  unknown_key: []\n', /auth/);
    fails(
      'auth:\n  providers: [{ type: gitlab, client_id: a }, { type: gitlab, client_id: b, host: GitLab.com }]\n',
      /repeated/,
    );
    fails(
      'auth:\n  gitlab: [{ host: gitlab.com, client_id: a }]\n  providers: [{ type: gitlab, client_id: b }]\n',
      /repeated/,
    );
  });
  it('the error message starts with a heading and lists one field per line', () => {
    try {
      parseConfig('auth:\n  providers: [{ type: github }]\n');
      expect.unreachable();
    } catch (e) {
      const m = (e as Error).message.split('\n');
      expect(m[0]).toBe('The configuration is not valid:');
      expect(m.slice(1).every((l) => l.startsWith('  - auth.providers.0.'))).toBe(true);
      expect(m.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('personal_links', () => {
  const sign = 'auth:\n  providers: [{ type: gitlab, client_id: abc }]\n  key_proxy: https://keys.example.com\n';
  const paths = (yaml: string): string[] => {
    const r = checkConfig(parseYaml(yaml));
    return r.ok ? [] : r.issues.map((i) => `${i.path}:${i.code}`);
  };
  it('is on by default and can be turned off where somebody can still enter', () => {
    expect(parseConfig('').personal_links).toBe(true);
    expect(parseConfig(`personal_links: false\nencrypt: true\n${sign}`).personal_links).toBe(false);
    expect(paths('personal_links: false')).toEqual([]);
  });
  it('is refused on an encrypted instance that nobody could enter', () => {
    const refused = ['personal_links:links.noSignIn'];
    expect(paths('personal_links: false\nencrypt: true')).toEqual(refused);
    expect(
      paths('personal_links: false\nencrypt: true\nauth: { providers: [{ type: gitlab, client_id: abc }] }'),
    ).toEqual(refused);
    expect(paths('personal_links: false\nencrypt: true\nauth: { key_proxy: "https://keys.example.com" }')).toEqual(
      refused,
    );
    expect(
      paths(
        'personal_links: false\nencrypt: true\nauth: { key_proxy: "https://keys.example.com", providers: [{ type: gitlab, client_id: abc, visible: false }] }',
      ),
    ).toEqual(refused);
  });
  it('is refused together with admin_by_link', () => {
    expect(paths(`personal_links: false\nadmin_by_link: true\nencrypt: true\n${sign}`)).toEqual([
      'admin_by_link:links.adminByLink',
    ]);
  });
});
