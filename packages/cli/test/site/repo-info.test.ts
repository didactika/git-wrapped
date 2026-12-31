import { describe, expect, it } from 'vitest';
import { repoInfo } from '../../src/site/repo-info';

describe('repository data for “Sync now”', () => {
  it('without GitHub environment there is no repository and the workflow is wrapped.yml', () => {
    expect(repoInfo({})).toEqual({ repository: null, workflow: 'wrapped.yml' });
  });
  it('takes the repository from GITHUB_REPOSITORY', () => {
    expect(repoInfo({ GITHUB_REPOSITORY: 'didactika/wrapped' }).repository).toBe('didactika/wrapped');
  });
  it('drops values that are not owner/name', () => {
    expect(repoInfo({ GITHUB_REPOSITORY: '../etc' }).repository).toBeNull();
    expect(repoInfo({ GITHUB_REPOSITORY: 'a/b/c' }).repository).toBeNull();
    expect(repoInfo({ GITHUB_REPOSITORY: '' }).repository).toBeNull();
  });
  it('GW_WORKFLOW rules over the running workflow, and this over the default', () => {
    const ref = 'didactika/wrapped/.github/workflows/pages.yml@refs/heads/main';
    expect(repoInfo({ GITHUB_WORKFLOW_REF: ref }).workflow).toBe('pages.yml');
    expect(repoInfo({ GITHUB_WORKFLOW_REF: ref, GW_WORKFLOW: 'site.yaml' }).workflow).toBe('site.yaml');
    expect(repoInfo({ GITHUB_WORKFLOW_REF: 'otra/cosa@refs/heads/main' }).workflow).toBe('wrapped.yml');
  });
});
