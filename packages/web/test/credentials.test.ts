/** Qué hay que hacer para dar una credencial en cada despliegue y cómo se lista su estado. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEPLOYMENTS, encryptJSON, importKey } from '@git-wrapped/core';
import { HOW, checkedAt, credentialRows, deploymentKind, secretName, steps } from '../src/admin/credentials';
import { loadCredentials, loadSite } from '../src/data';
import en from '../src/locales/admin/en.json';
import es from '../src/locales/admin/es.json';

const copies = (s: ReturnType<typeof steps>) => s.flatMap((x) => (x.copy ? [x.copy] : []));

describe('pasos', () => {
  it('GitHub Actions: el secreto, el enlace a los secretos del repositorio y la línea del flujo', () => {
    const got = steps({ deployment: 'github-actions', name: 'GITHUB_TOKEN', repository: 'acme/wrapped' });
    // GitHub no admite un secreto que empiece por GITHUB_.
    expect(copies(got)).toEqual(['WRAPPED_GITHUB_TOKEN', 'GITHUB_TOKEN: ${{ secrets.WRAPPED_GITHUB_TOKEN }}']);
    expect(got[0]!.link?.href).toBe('https://github.com/acme/wrapped/settings/secrets/actions/new');
    expect(secretName('GITLAB_TOKEN')).toBe('GITLAB_TOKEN');
    expect(steps({ deployment: 'github-actions', name: 'X', repository: 'javascript:alert(1)' })[0]!.link).toBeUndefined();
  });
  it('Compose: la línea de .env o el archivo; una clave de varias líneas, solo como archivo', () => {
    expect(copies(steps({ deployment: 'compose', name: 'GITEA_TOKEN' }))).toEqual(["GITEA_TOKEN=''", 'GITEA_TOKEN_FILE=/run/credentials/gitea_token', 'docker compose up -d sync']);
    expect(copies(steps({ deployment: 'compose', name: 'DEPLOY_KEY', multiline: true }))[0]).toBe('DEPLOY_KEY_FILE=/run/credentials/deploy_key');
    // Son dos opciones y un paso común; con una clave no hay nada que elegir.
    expect(steps({ deployment: 'compose', name: 'GITEA_TOKEN' }).map((s) => s.option)).toEqual(['env', 'file', 'file', undefined]);
    expect(steps({ deployment: 'compose', name: 'DEPLOY_KEY', multiline: true }).some((s) => s.option)).toBe(false);
  });
  it('GitLab CI: una variable enmascarada; una clave de varias líneas, una variable de tipo File', () => {
    expect(copies(steps({ deployment: 'gitlab-ci', name: 'GITEA_TOKEN' }))).toEqual(['GITEA_TOKEN']);
    expect(copies(steps({ deployment: 'gitlab-ci', name: 'DEPLOY_KEY', multiline: true }))).toEqual(['DEPLOY_KEY_FILE']);
  });
  it('Kubernetes: la clave del Secret', () => {
    expect(copies(steps({ deployment: 'kubernetes', name: 'GITEA_TOKEN' }))).toEqual(['GITEA_TOKEN']);
  });
  it('cada despliegue tiene sus textos en las dos lenguas y ninguno lleva un valor', () => {
    for (const deployment of DEPLOYMENTS) for (const multiline of [false, true]) {
      for (const s of steps({ deployment, name: 'N', multiline, repository: 'a/b' })) for (const key of [s.text, ...(s.link ? [s.link.text] : [])]) {
        expect(en).toHaveProperty([key]); expect(es).toHaveProperty([key]);
      }
    }
    expect(deploymentKind(undefined)).toBe('manual');
    expect(deploymentKind('<script>')).toBe('manual');
  });
});

describe('lista', () => {
  const sources = [{ type: 'github', org: 'acme', token_env: 'GITHUB_TOKEN' }, { type: 'git', path: '.' }, { type: 'gitea', token_env: 'GITEA_TOKEN' }];
  const report = { at: '', sources: [{ source: 2, type: 'gitea', credentials: [{ field: 'token_env', name: 'GITEA_TOKEN', state: 'rejected' }] }, { source: 0, type: 'github', credentials: [{ field: 'token_env', name: 'OTHER', state: 'present' }] }] };
  it('une cada fuente con lo que se encontró en su posición y con su nombre', () => {
    const rows = credentialRows(sources, report, (s) => s.type);
    expect(rows.map((r) => [r.key, r.credentials[0]!.state])).toEqual([['0', 'unknown'], ['2', 'rejected']]);
  });
  it('sin la configuración, lista lo del informe; sin informe legible, nada', () => {
    expect(credentialRows(null, report, () => '')).toHaveLength(2);
    expect(credentialRows(null, { nope: 1 }, () => '')).toEqual([]);
  });
});

describe('estado', () => {
  afterEach(() => vi.unstubAllGlobals());
  const report = { at: '2026-03-02T10:00:00Z', sources: [] };

  it('dice cómo se añade, se cambia o se corrige, y cuándo se comprobó', () => {
    expect([HOW.missing, HOW.present, HOW.expiring, HOW.rejected]).toEqual(['adm.cred.how', 'adm.cred.change', 'adm.cred.change', 'adm.cred.fix']);
    expect(checkedAt(report)).toBe(report.at);
    expect(checkedAt(null)).toBeNull();
  });

  it('reads the index of an encrypted instance from the administration area, and only with the key of an administrator', async () => {
    const own = 'k'.repeat(43); const dataKey = 'd'.repeat(43);
    const site = { index: [{ id: 'ana' }], summary: [], config: 'title: X', rules: null };
    const files: Record<string, string> = {
      './data/admin/f1.enc': await encryptJSON({ dataKey, pad: 'x' }, own, 'admin/f1'),
      './data/admin/f2.enc': await encryptJSON({ pad: 'x' }, 'z'.repeat(43), 'admin/f2'),
      './data/admin/site.enc': await encryptJSON(site, dataKey, 'admin/site'),
    };
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { asked.push(String(url)); return new Response(files[String(url)] ?? '', { status: files[String(url)] ? 200 : 404 }); });
    const keys = { get: async () => importKey(own) };
    expect(await loadSite({ encrypted: true }, { provider: 'link', access: { file: 'f1' } }, keys)).toEqual(site);
    expect(await loadSite({ encrypted: true }, { provider: 'github', access: { file: 'f2' } }, keys)).toBeNull();
    expect(await loadSite({ encrypted: true }, { provider: 'demo' }, keys)).toBeNull();
    expect(asked.some((u) => /index\.json|summary\.json/.test(u))).toBe(false);
    expect(await loadCredentials({ encrypted: true }, { access: { file: 'f1' } }, keys)).toBeNull();
  });

  it('en una instancia cifrada lee la copia de quien administra con su clave, y sin ella no pide nada', async () => {
    const raw = 'k'.repeat(43);
    const blob = await encryptJSON(report, raw, 'admin/f1');
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { asked.push(String(url)); return new Response(blob); });
    const key = await importKey(raw);
    const keys = { get: async (file: string) => (file === 'f1' ? key : null) };
    expect(await loadCredentials({ encrypted: true }, { access: { file: 'f1' } }, keys)).toEqual(report);
    expect(asked[0]).toContain('data/admin/f1.enc');
    expect(await loadCredentials({ encrypted: true }, {}, keys)).toBeNull();
    expect(await loadCredentials({ encrypted: true }, { access: { file: 'f2' } }, keys)).toBeNull();
    expect(asked).toHaveLength(1);
  });
});
