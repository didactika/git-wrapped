import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src';

describe('configuración de inicio de sesión', () => {
  it('por defecto no hay inicio de sesión ni administradores', () => {
    const c = parseConfig('title: X\n');
    expect(c.auth).toEqual({ gitlab: [] });
    expect(c.admins).toEqual([]);
  });
  it('lee GitHub, GitLab, el intermediario de claves y los administradores', () => {
    const c = parseConfig(`auth:
  github: { client_id: Iv1.abc, proxy: https://wrapped-auth.example.workers.dev }
  gitlab: [{ host: gitlab.example.com, client_id: xyz }]
  key_proxy: https://wrapped-auth.example.workers.dev
admins: [hector-ae21, e2rd0]
`);
    expect(c.auth.github).toEqual({ client_id: 'Iv1.abc', proxy: 'https://wrapped-auth.example.workers.dev' });
    expect(c.auth.gitlab).toEqual([{ host: 'gitlab.example.com', client_id: 'xyz' }]);
    expect(c.auth.key_proxy).toBe('https://wrapped-auth.example.workers.dev');
    expect(c.admins).toEqual(['hector-ae21', 'e2rd0']);
  });
  it('rechaza valores no válidos', () => {
    expect(() => parseConfig('auth:\n  github: { client_id: a }\n')).toThrow();
    expect(() => parseConfig('auth:\n  github: { client_id: a, proxy: no-es-url }\n')).toThrow();
    expect(() => parseConfig('auth:\n  key_proxy: ftp://x.org\n')).toThrow();
    expect(() => parseConfig('auth:\n  gitlab: [{ host: a.b }]\n')).toThrow();
    expect(() => parseConfig('admins: [""]\n')).toThrow();
  });
});
