/** Qué hay que hacer para dar una credencial en cada despliegue y cómo se lista su estado. */
import { describe, expect, it } from 'vitest';
import { DEPLOYMENTS } from '@git-wrapped/core';
import { credentialRows, deploymentKind, secretName, steps } from '../src/admin/credentials';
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
    expect(copies(steps({ deployment: 'compose', name: 'GITEA_TOKEN' }))).toEqual(['GITEA_TOKEN=', 'GITEA_TOKEN_FILE=/run/credentials/gitea_token', 'docker compose up -d sync']);
    expect(copies(steps({ deployment: 'compose', name: 'DEPLOY_KEY', multiline: true }))[0]).toBe('DEPLOY_KEY_FILE=/run/credentials/deploy_key');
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
