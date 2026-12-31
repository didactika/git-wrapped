import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ADMIN_ROUTES, SAVE_BODY } from '../../src/routes/admin/admin.limits';

/** The proxies of the self-hosted deployments name every route they let through: a new one must be added to each. */
const read = (file: string): string =>
  readFileSync(new URL(`../../../../deploy/${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const nginx = read('compose/nginx.conf');

/** The locations that pass to the sign-in service: which paths each one takes and the largest body it accepts. */
const locations = [...nginx.matchAll(/^ {2}location (=|~) (\S+) \{\n([\s\S]*?)^ {2}\}/gm)]
  .filter(([, , , block]) => block!.includes('proxy_pass http://auth:'))
  .map(([, kind, pattern, block]) => ({
    match: (path: string) => (kind === '=' ? path === pattern : new RegExp(pattern!).test(path)),
    bytes: Number(/client_max_body_size (\d+)k;/.exec(block!)![1]) * 1024,
  }));

describe('proxies of the self-hosted deployments', () => {
  it('nginx passes every route of the administration, and no answer of them is stored', () => {
    const noStore = new RegExp(/~(\S+) "no-store";/.exec(nginx)![1]!);
    expect(ADMIN_ROUTES.filter((r) => !locations.some((l) => l.match(r)))).toEqual([]);
    expect(ADMIN_ROUTES.filter((r) => !noStore.test(r))).toEqual([]);
  });

  it('nginx lets the largest save through', () => {
    expect(locations.find((l) => l.match('/admin/settings'))!.bytes).toBeGreaterThanOrEqual(SAVE_BODY);
  });

  it('the Kubernetes Ingress routes them, and lets the largest save through', () => {
    const yaml = read('kubernetes/70-ingress.yaml');
    expect(
      ADMIN_ROUTES.filter(
        (r) => !yaml.includes(`{ path: ${r}, pathType: Exact, backend: { service: { name: wrapped-auth,`),
      ),
    ).toEqual([]);
    expect(Number(/proxy-body-size: (\d+)k/.exec(yaml)![1]) * 1024).toBeGreaterThanOrEqual(SAVE_BODY);
  });

  it('the Helm Ingress routes them', () => {
    const list = /range list ([^}]*) \}\}/.exec(read('helm/git-wrapped/templates/ingress.yaml'))![1]!;
    const own = read('helm/git-wrapped/templates/ingress.yaml');
    expect(ADMIN_ROUTES.filter((r) => !list.includes(`"${r}"`) && !own.includes(`- path: ${r}\n`))).toEqual([]);
  });
});
