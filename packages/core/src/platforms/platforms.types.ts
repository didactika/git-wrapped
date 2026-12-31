/**
 * Catalogue of the git platforms the engine can read. Each entry describes, in one place:
 *  - the configuration schema of its source (`sources[]`),
 *  - the data the interface needs to offer it (name, icon, fields, help, environment variable, permissions),
 *  - which metrics it brings, so that screens without data are left out,
 *  - how its accounts are recognised (family, default server, bots) and whether it supports sign-in.
 * The collector of each platform lives in `@git-wrapped/collect`; nothing here depends on Node.
 */

export type PlatformId =
  | 'github'
  | 'gitlab'
  | 'bitbucket'
  | 'bitbucket-server'
  | 'gitea'
  | 'forgejo'
  | 'codeberg'
  | 'gogs'
  | 'azure-devops'
  | 'sourcehut'
  | 'gerrit'
  | 'git'
  | 'git-remote';

export interface Localized {
  en: string;
  es: string;
}

export interface PlatformField {
  name: string;
  /** Name of the field in forms. */
  label: Localized;
  required: boolean;
  kind: 'text' | 'list' | 'number' | 'boolean' | 'env' | 'host' | 'choice' | 'filter';
  default?: string | number | boolean | string[];
  help: Localized;
}

export type LineSupport = 'exact' | 'estimated' | 'files' | 'none';

export interface Capabilities {
  commits: boolean;
  /** Lines added and deleted per commit. */
  lines: LineSupport;
  /** Lines per language: exact (per file), estimated (from the languages of the repository) or none. */
  languages: 'exact' | 'estimated' | 'none';
  pulls: boolean;
  reviews: boolean;
  issues: boolean;
  pipelines: boolean;
}

export interface OAuthInfo {
  /** `pkce`: the browser exchanges the code without a secret. `proxy`: the sign-in service keeps the secret. */
  flow: 'pkce' | 'proxy';
  scope: string;
  hostRequired: boolean;
  /** Whether sign-in needs the address of the sign-in service (`required`), accepts it (`optional`) or does not use it (`none`). */
  proxy: 'required' | 'optional' | 'none';
  /** With `true`, the platform has tenants (Azure DevOps uses Microsoft Entra). */
  tenant?: boolean;
  /** Whether the provider carries the server of the instance (`auth.providers[].host`). */
  host: boolean;
  /** How to create the sign-in application: what is created, where and with which permissions. */
  app: { create: Localized; where: Localized; settings: Localized };
}

/** An additional identifier of an account (Azure DevOps: Microsoft Entra tenant and object). All of them or none. */
export interface AccountIdentity {
  name: 'tenant' | 'subject';
  label: Localized;
  pattern: string;
}

/** How an account of the platform is written in `people[].accounts`, to offer and check it in a form. */
export interface AccountFormat {
  /** Name the account is offered under, if it is not that of the platform. */
  name?: Localized;
  /** What the `login` is. */
  label: Localized;
  placeholder: string;
  hint: Localized;
  /** Expression the `login` must match. Only forms apply it: the schema accepts any text. */
  pattern: string;
  /** Whether the account carries `host`. */
  host: 'required' | 'optional' | 'none';
  /** Sign that precedes the `login` and is added if missing (SourceHut, “~”). */
  prefix?: string;
  /** The `login` is an e-mail address of which only the part before “@” is published. */
  email?: boolean;
  /** The browser can ask the platform whether the account exists (on its default server only). */
  lookup?: boolean;
  identity?: AccountIdentity[];
  identityHint?: Localized;
}

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  /** Icon identifier (name in Simple Icons, or “git”). */
  icon: string;
  /** Platforms that share accounts and collector: “forgejo” and “codeberg” are “gitea”. */
  family: string;
  /** `api`: read through the web API. `git`: read with git. */
  kind: 'api' | 'git';
  defaultHost?: string;
  hostRequired: boolean;
  /** Default environment variable of the token. */
  tokenEnv?: string;
  /** Environment variable of the user, when authentication needs a user and a password. */
  userEnv?: string;
  /** Minimum permissions of the token, as the platform names them. */
  permissions: string[];
  /** Note about credentials. */
  help: Localized;
  capabilities: Capabilities;
  /** With `null`, the platform offers no web sign-in to build a button with. */
  oauth: OAuthInfo | null;
  /** With `null`, its authors are identified by e-mail only: they are written as `git` accounts. */
  account: AccountFormat | null;
  fields: PlatformField[];
  /** Expression that recognises automation accounts (the name is already in lower case). */
  botPattern: string;
  /** YAML fragment of an example source. */
  example: string;
}
