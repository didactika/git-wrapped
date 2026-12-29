/**
 * Identidad estable de una cuenta. El nombre de usuario de GitHub, GitLab, Gitea, Forgejo y Codeberg se puede cambiar y, una vez libre,
 * lo puede registrar otra persona; su identificador numérico, no. Bitbucket Cloud ya se identifica por `account_id` y Azure DevOps por
 * el inquilino y el objeto de Microsoft Entra.
 */

/** Plataformas en las que la cuenta se comprueba además por su identificador numérico. */
export const usesNumericId = (platform: string): boolean => ['github', 'gitlab', 'gitea', 'forgejo', 'codeberg'].includes(platform);

/**
 * Lo que un sitio sin cifrar publica para reconocer una cuenta de Azure DevOps sin publicar su correo, su inquilino ni su objeto:
 * el SHA-256 de `tid:oid`. Los dos son GUID aleatorios, así que no se pueden adivinar a partir de este valor.
 */
export async function azureIdentity(tenant: string, subject: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`azure-devops:${tenant}:${subject}`.toLowerCase()));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
