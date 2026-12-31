/**
 * Stable identity of an account. The username of GitHub, GitLab, Gitea, Forgejo and Codeberg can be changed and, once free,
 * registered by someone else; its numeric identifier cannot. Bitbucket Cloud is already identified by `account_id` and Azure DevOps by
 * the tenant and object of Microsoft Entra.
 */

/** Platforms where the account is also checked by its numeric identifier. */
export const usesNumericId = (platform: string): boolean =>
  ['github', 'gitlab', 'gitea', 'forgejo', 'codeberg'].includes(platform);

/**
 * What an unencrypted site publishes to recognise an Azure DevOps account without publishing its e-mail address, tenant or object:
 * the SHA-256 of `tid:oid`. Both are random GUIDs, so they cannot be guessed from this value.
 */
export async function azureIdentity(tenant: string, subject: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`azure-devops:${tenant}:${subject}`.toLowerCase()),
  );
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
