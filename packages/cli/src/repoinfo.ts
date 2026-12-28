/** Datos del repositorio que publica el sitio, para el botón «Sincronizar ahora» de la web. */
export interface RepoInfo { repository: string | null; workflow: string }

/**
 * `repository` sale de GITHUB_REPOSITORY (propietario/nombre) y es null fuera de GitHub Actions.
 * `workflow` es el archivo del flujo: GW_WORKFLOW si se indica; si no, el que ejecuta la compilación (GITHUB_WORKFLOW_REF); si no, wrapped.yml.
 */
export function repoInfo(env: Record<string, string | undefined>): RepoInfo {
  const repo = (env.GITHUB_REPOSITORY ?? '').trim();
  const fromRef = /\/\.github\/workflows\/([^@/]+\.ya?ml)@/.exec(env.GITHUB_WORKFLOW_REF ?? '')?.[1];
  return { repository: /^(?!\.+\/)[\w.-]+\/(?!\.+$)[\w.-]+$/.test(repo) ? repo : null, workflow: (env.GW_WORKFLOW ?? '').trim() || fromRef || 'wrapped.yml' };
}
