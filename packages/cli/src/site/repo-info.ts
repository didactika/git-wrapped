/** Data of the repository that publishes the site, for the “Sync now” button of the web. */
export interface RepoInfo {
  repository: string | null;
  workflow: string;
}

/**
 * `repository` comes from GITHUB_REPOSITORY (owner/name) and is null outside GitHub Actions.
 * `workflow` is the workflow file: GW_WORKFLOW if given; otherwise the one running the build (GITHUB_WORKFLOW_REF); otherwise wrapped.yml.
 */
export function repoInfo(env: Record<string, string | undefined>): RepoInfo {
  const repo = (env.GITHUB_REPOSITORY ?? '').trim();
  const fromRef = /\/\.github\/workflows\/([^@/]+\.ya?ml)@/.exec(env.GITHUB_WORKFLOW_REF ?? '')?.[1];
  return {
    repository: /^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(repo) ? repo : null,
    workflow: (env.GW_WORKFLOW ?? '').trim() || fromRef || 'wrapped.yml',
  };
}
