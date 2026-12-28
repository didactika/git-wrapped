import { describe, expect, it } from 'vitest';
import { repoInfo } from '../src/repoinfo';

describe('datos del repositorio para «Sincronizar ahora»', () => {
  it('sin entorno de GitHub no hay repositorio y el flujo es wrapped.yml', () => {
    expect(repoInfo({})).toEqual({ repository: null, workflow: 'wrapped.yml' });
  });
  it('toma el repositorio de GITHUB_REPOSITORY', () => {
    expect(repoInfo({ GITHUB_REPOSITORY: 'didactika/wrapped' }).repository).toBe('didactika/wrapped');
  });
  it('descarta valores que no son propietario/nombre', () => {
    expect(repoInfo({ GITHUB_REPOSITORY: '../etc' }).repository).toBeNull();
    expect(repoInfo({ GITHUB_REPOSITORY: 'a/b/c' }).repository).toBeNull();
    expect(repoInfo({ GITHUB_REPOSITORY: '' }).repository).toBeNull();
  });
  it('GW_WORKFLOW manda sobre el flujo en ejecución, y este sobre el valor por defecto', () => {
    const ref = 'didactika/wrapped/.github/workflows/pages.yml@refs/heads/main';
    expect(repoInfo({ GITHUB_WORKFLOW_REF: ref }).workflow).toBe('pages.yml');
    expect(repoInfo({ GITHUB_WORKFLOW_REF: ref, GW_WORKFLOW: 'site.yaml' }).workflow).toBe('site.yaml');
    expect(repoInfo({ GITHUB_WORKFLOW_REF: 'otra/cosa@refs/heads/main' }).workflow).toBe('wrapped.yml');
  });
});
