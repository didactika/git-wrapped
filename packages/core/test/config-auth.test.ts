import { describe, expect, it } from 'vitest';
import { parseConfig, resolveProviders } from '../src';

const PROXY = 'https://wrapped-auth.example.workers.dev';

describe('configuración de inicio de sesión', () => {
  it('por defecto no hay inicio de sesión ni administradores', () => {
    const c = parseConfig('title: X\n');
    expect(c.auth).toEqual({ providers: [], gitlab: [] });
    expect(resolveProviders(c.auth)).toEqual([]);
    expect(c.admins).toEqual([]);
  });
  it('lee las formas abreviadas, el servicio de claves y los administradores', () => {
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
  it('providers[]: etiqueta, orden, visibilidad y GitLab autoalojado', () => {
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
  it('rechaza valores no válidos con mensajes que nombran el campo', () => {
    fails('auth:\n  github: { client_id: a }\n', /auth\.github\.proxy/);
    fails('auth:\n  github: { client_id: a, proxy: no-es-url }\n', /auth\.github\.proxy: debe ser una URL/);
    fails('auth:\n  key_proxy: ftp://x.org\n', /auth\.key_proxy/);
    fails('auth:\n  gitlab: [{ host: a.b }]\n', /auth\.gitlab\.0\.client_id/);
    fails('admins: [""]\n', /admins\.0/);
    fails('auth:\n  providers: [{ type: bitbucket, client_id: a }]\n', /auth\.providers\.0\.type: debe ser «github» o «gitlab»/);
    fails('auth:\n  providers: [{ type: github, client_id: a }]\n', /auth\.providers\.0\.proxy: es obligatorio con GitHub/);
    fails(`auth:\n  providers: [{ type: github, client_id: a, proxy: ${PROXY}, host: x.y }]\n`, /auth\.providers\.0\.host/);
    fails(`auth:\n  providers: [{ type: gitlab, client_id: a, proxy: ${PROXY} }]\n`, /auth\.providers\.0\.proxy: GitLab usa PKCE/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: a, host: "no valido/x" }]\n', /auth\.providers\.0\.host/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: "" }]\n', /auth\.providers\.0\.client_id/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: a, order: 1.5 }]\n', /auth\.providers\.0\.order/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: a, secret: s }]\n', /auth\.providers\.0/);
    fails('auth:\n  proveedores: []\n', /auth/);
    fails('auth:\n  providers: [{ type: gitlab, client_id: a }, { type: gitlab, client_id: b, host: GitLab.com }]\n', /repetido/);
    fails('auth:\n  gitlab: [{ host: gitlab.com, client_id: a }]\n  providers: [{ type: gitlab, client_id: b }]\n', /repetido/);
  });
  it('el mensaje de error empieza por un encabezado y lista un campo por línea', () => {
    try { parseConfig('auth:\n  providers: [{ type: github }]\n'); expect.unreachable(); } catch (e) {
      const m = (e as Error).message.split('\n');
      expect(m[0]).toBe('La configuración no es válida:');
      expect(m.slice(1).every((l) => l.startsWith('  - auth.providers.0.'))).toBe(true);
      expect(m.length).toBeGreaterThanOrEqual(2);
    }
  });
});
