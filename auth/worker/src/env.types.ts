export interface Env {
  /** Allowed site origins, separated by commas (for example `https://wrapped.example.org`). */
  ALLOWED_ORIGINS: string;
  /** Client ID of the GitHub App (or OAuth App) used to sign in. */
  GITHUB_CLIENT_ID?: string;
  /** Client secret of that application (secret). */
  GITHUB_CLIENT_SECRET?: string;
  /**
   * Allowed GitLab instances, separated by commas, as `host=client_id` (for example `gitlab.example.com=abc123`). Without the client id
   * of the application, /key hands out no keys of that instance.
   */
  GITLAB_HOSTS?: string;
  /** Allowed Gitea, Forgejo and Codeberg servers, separated by commas: `host` or `host=client_id`. */
  GITEA_HOSTS?: string;
  /** Client ID of the Bitbucket Cloud OAuth consumer and its secret (secret). */
  BITBUCKET_CLIENT_ID?: string;
  BITBUCKET_CLIENT_SECRET?: string;
  /** Client ID of the Microsoft Entra application for Azure DevOps and the allowed tenants (`tid`, GUID), separated by commas. Without tenants no keys are handed out. */
  AZURE_CLIENT_ID?: string;
  AZURE_TENANTS?: string;
  /** JSON `{ "github:<login>": {file,key,admin,id}, "gitlab:<host>:<login>": {...} }` (secret). */
  ACCOUNTS?: string;
  /**
   * The same map split into `ACCOUNTS_1` … `ACCOUNTS_<n>`, for a team that does not fit in one secret (a Cloudflare one holds 5 KB).
   * When it is set only those parts are read, all of them or none; `ACCOUNTS` is then ignored.
   */
  ACCOUNTS_PARTS?: string;
  [part: `ACCOUNTS_${number}`]: string | undefined;
  /**
   * Where the administration saves: a private repository (`owner/name`) and the GitHub App with “Contents: write” installed only
   * on it, with its private key (secret). Without the three, nothing can be saved from the site.
   */
  SETTINGS_REPOSITORY?: string;
  SETTINGS_APP_ID?: string;
  SETTINGS_APP_KEY?: string;
  /**
   * Public key of `git-wrapped credentials keys`: with it, an administrator can save credentials of the sources, sealed for the
   * build. The private key is never given to this service.
   */
  CREDENTIALS_PUBLIC_KEY?: string;
  /** POST requests per minute and IP address. 0 turns the limit off. 30 by default. */
  RATE_LIMIT_PER_MINUTE?: string;
}
