/** What has to be done to give a credential on each deployment and how its state is listed. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEPLOYMENTS, encryptJSON, importKey } from '@git-wrapped/core';
import {
  HOW,
  checkedAt,
  credentialOrigin,
  credentialRows,
  deploymentKind,
  secretName,
  steps,
  storableCredentials,
} from '../../../src/features/admin/sources/credentials';
import { loadCredentials, loadSite } from '../../../src/data/data';
import en from '../../../src/locales/admin/en.json';
import es from '../../../src/locales/admin/es.json';

const copies = (s: ReturnType<typeof steps>) => s.flatMap((x) => (x.copy ? [x.copy] : []));

describe('saved credentials', () => {
  it('each name is saved for the type and the server of its source, and never the keys of the instance', () => {
    const got = storableCredentials([
      { type: 'gitlab', host: 'gitlab.example.com', token_env: 'GITLAB_TOKEN' },
      { type: 'gitea', host: 'a.example.com', token_env: 'WRAPPED_MASTER_KEY' },
      { type: 'gitea', host: '', token_env: 'NO_SERVER_YET' },
    ]);
    expect([...got.keys()]).toEqual(['GITLAB_TOKEN']);
    expect(got.get('GITLAB_TOKEN')).toMatchObject({ type: 'gitlab', host: 'gitlab.example.com', shared: false });
  });
  it('says where a value comes from: the environment over a saved one', () => {
    expect(credentialOrigin('present', false, { name: 'X' })).toBe('environment');
    expect(credentialOrigin('rejected', undefined, undefined)).toBe('environment');
    expect(credentialOrigin('present', true, { name: 'X' })).toBe('saved');
    expect(credentialOrigin('missing', false, { name: 'X' })).toBe('saved');
    expect(credentialOrigin('missing', false, undefined)).toBe('missing');
    expect(credentialOrigin('unknown', false, undefined)).toBeNull();
    // Removed since the last build read it.
    expect(credentialOrigin('present', true, undefined)).toBeNull();
  });
});

describe('pasos', () => {
  it('GitHub Actions: the secret, the link to the repository secrets and the line of the workflow', () => {
    const got = steps({ deployment: 'github-actions', name: 'GITHUB_TOKEN', repository: 'acme/wrapped' });
    // GitHub does not accept a secret that starts with GITHUB_.
    expect(copies(got)).toEqual(['WRAPPED_GITHUB_TOKEN', 'GITHUB_TOKEN: ${{ secrets.WRAPPED_GITHUB_TOKEN }}']);
    expect(got[0]!.link?.href).toBe('https://github.com/acme/wrapped/settings/secrets/actions/new');
    expect(secretName('GITLAB_TOKEN')).toBe('GITLAB_TOKEN');
    expect(
      steps({ deployment: 'github-actions', name: 'X', repository: 'javascript:alert(1)' })[0]!.link,
    ).toBeUndefined();
  });
  it('Compose: the .env line or the file; a multi-line key, only as a file', () => {
    expect(copies(steps({ deployment: 'compose', name: 'GITEA_TOKEN' }))).toEqual([
      "GITEA_TOKEN=''",
      'GITEA_TOKEN_FILE=/run/credentials/gitea_token',
      'docker compose up -d sync',
    ]);
    expect(copies(steps({ deployment: 'compose', name: 'DEPLOY_KEY', multiline: true }))[0]).toBe(
      'DEPLOY_KEY_FILE=/run/credentials/deploy_key',
    );
    // They are two options and a common step; with a key there is nothing to choose.
    expect(steps({ deployment: 'compose', name: 'GITEA_TOKEN' }).map((s) => s.option)).toEqual([
      'env',
      'file',
      'file',
      undefined,
    ]);
    expect(steps({ deployment: 'compose', name: 'DEPLOY_KEY', multiline: true }).some((s) => s.option)).toBe(false);
  });
  it('GitLab CI: a masked variable; a multi-line key, a File variable', () => {
    expect(copies(steps({ deployment: 'gitlab-ci', name: 'GITEA_TOKEN' }))).toEqual(['GITEA_TOKEN']);
    expect(copies(steps({ deployment: 'gitlab-ci', name: 'DEPLOY_KEY', multiline: true }))).toEqual([
      'DEPLOY_KEY_FILE',
    ]);
  });
  it('Kubernetes: the key of the Secret', () => {
    expect(copies(steps({ deployment: 'kubernetes', name: 'GITEA_TOKEN' }))).toEqual(['GITEA_TOKEN']);
  });
  it('each deployment has its texts in both languages and none carries a value', () => {
    for (const deployment of DEPLOYMENTS)
      for (const multiline of [false, true]) {
        for (const s of steps({ deployment, name: 'N', multiline, repository: 'a/b' }))
          for (const key of [s.text, ...(s.link ? [s.link.text] : [])]) {
            expect(en).toHaveProperty([key]);
            expect(es).toHaveProperty([key]);
          }
      }
    expect(deploymentKind(undefined)).toBe('manual');
    expect(deploymentKind('<script>')).toBe('manual');
  });
});

describe('list', () => {
  const sources = [
    { type: 'github', org: 'acme', token_env: 'GITHUB_TOKEN' },
    { type: 'git', path: '.' },
    { type: 'gitea', token_env: 'GITEA_TOKEN' },
  ];
  const report = {
    at: '',
    sources: [
      { source: 2, type: 'gitea', credentials: [{ field: 'token_env', name: 'GITEA_TOKEN', state: 'rejected' }] },
      { source: 0, type: 'github', credentials: [{ field: 'token_env', name: 'OTHER', state: 'present' }] },
    ],
  };
  it('joins each source with what was found at its position and under its name', () => {
    const rows = credentialRows(sources, report, (s) => s.type);
    expect(rows.map((r) => [r.key, r.credentials[0]!.state])).toEqual([
      ['0', 'unknown'],
      ['2', 'rejected'],
    ]);
  });
  it('without the configuration, lists what the report has; without a readable report, nothing', () => {
    expect(credentialRows(null, report, () => '')).toHaveLength(2);
    expect(credentialRows(null, { nope: 1 }, () => '')).toEqual([]);
  });
});

describe('estado', () => {
  afterEach(() => vi.unstubAllGlobals());
  const report = { at: '2026-03-02T10:00:00Z', sources: [] };

  it('says how it is added, changed or fixed, and when it was checked', () => {
    expect([HOW.missing, HOW.present, HOW.expiring, HOW.rejected]).toEqual([
      'adm.cred.how',
      'adm.cred.change',
      'adm.cred.change',
      'adm.cred.fix',
    ]);
    expect(checkedAt(report)).toBe(report.at);
    expect(checkedAt(null)).toBeNull();
  });

  it('reads the index of an encrypted instance from the administration area, and only with the key of an administrator', async () => {
    const own = 'k'.repeat(43);
    const dataKey = 'd'.repeat(43);
    const site = { index: [{ id: 'ana' }], summary: [], config: 'title: X', rules: null };
    const files: Record<string, string> = {
      './data/admin/f1.enc': await encryptJSON({ dataKey, pad: 'x' }, own, 'admin/f1'),
      './data/admin/f2.enc': await encryptJSON({ pad: 'x' }, 'z'.repeat(43), 'admin/f2'),
      './data/admin/site.enc': await encryptJSON(site, dataKey, 'admin/site'),
    };
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(String(url));
      return new Response(files[String(url)] ?? '', { status: files[String(url)] ? 200 : 404 });
    });
    const keys = { get: async () => importKey(own) };
    expect(await loadSite({ encrypted: true }, { provider: 'link', access: { file: 'f1' } }, keys)).toEqual(site);
    expect(await loadSite({ encrypted: true }, { provider: 'github', access: { file: 'f2' } }, keys)).toBeNull();
    expect(await loadSite({ encrypted: true }, { provider: 'demo' }, keys)).toBeNull();
    expect(asked.some((u) => /index\.json|summary\.json/.test(u))).toBe(false);
    expect(await loadCredentials({ encrypted: true }, { access: { file: 'f1' } }, keys)).toBeNull();
  });

  it("on an encrypted instance reads the administrator's copy with their key, and without it asks for nothing", async () => {
    const raw = 'k'.repeat(43);
    const blob = await encryptJSON(report, raw, 'admin/f1');
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(String(url));
      return new Response(blob);
    });
    const key = await importKey(raw);
    const keys = { get: async (file: string) => (file === 'f1' ? key : null) };
    expect(await loadCredentials({ encrypted: true }, { access: { file: 'f1' } }, keys)).toEqual(report);
    expect(asked[0]).toContain('data/admin/f1.enc');
    expect(await loadCredentials({ encrypted: true }, {}, keys)).toBeNull();
    expect(await loadCredentials({ encrypted: true }, { access: { file: 'f2' } }, keys)).toBeNull();
    expect(asked).toHaveLength(1);
  });
});
