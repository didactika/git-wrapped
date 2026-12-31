import type { ArchivedYear, DesignChoice, LightPerson, WrappedBundle, YearsRule } from '@git-wrapped/core';

/** One sign-in method. `order` sorts the buttons and `visible: false` hides one without removing it. */
export interface AuthProvider {
  type: 'github' | 'gitlab' | 'gitea' | 'forgejo' | 'codeberg' | 'bitbucket' | 'azure-devops';
  label?: string;
  host?: string;
  tenant?: string;
  clientId: string;
  proxy?: string;
  order?: number;
  visible?: boolean;
}

/** Sign-in settings published in data/config.json (no secrets: the client secret lives in the proxy). */
export interface AuthConfig {
  /** The list of sign-in methods. When it is absent, the github and gitlab keys below are read instead. */
  providers?: AuthProvider[];
  github?: { clientId: string; proxy: string };
  gitlab?: { host: string; clientId: string }[];
  /** Base URL of the service that returns the personal file and key of an encrypted instance. */
  keyProxy?: string;
}

export interface PublicConfig {
  v: 1;
  title: string;
  languages: string[];
  timezone: string;
  period: string;
  publishOn: string | null;
  /** Which years are published, when the instance chooses them. */
  years?: YearsRule;
  /** Only where closed years are archived and the instance is open: what is kept of each published one. */
  archive?: ArchivedYear[];
  /** The administration saves by itself, in the store of settings behind the sign-in service. */
  settingsStore?: boolean;
  /** MM-DD from which the new year is the current one; absent when it is the default. */
  rollover?: string;
  /** The design each year wears, by year. */
  designs?: Record<string, DesignChoice>;
  /** `false` when the site compares nothing with the previous period; absent when it does. */
  comparePrevious?: boolean;
  /** `false` on an encrypted instance without personal links; absent when it has them. */
  personalLinks?: false;
  /** Where to subscribe to be told that a year is open; absent while the notices are off. */
  notices?: { platform: 'github' | 'gitlab'; name: string; url: string }[];
  encrypted: boolean;
  demo: boolean;
  generatedAt: string;
  people: number;
  demoId: string | null;
  /** Beside the example person (`demo_user`) there is real activity, and all of it is public. */
  publicData?: boolean;
  auth?: AuthConfig;
  /** Logins of the people who administer the instance: «login» for GitHub, «host/login» for GitLab. Empty on an encrypted instance. */
  admins?: string[];
  /** For each entry of `admins` whose account id is known, the ids that may administer: the name alone is then not enough. */
  adminIds?: Record<string, string[]>;
  /** Roles the demo offers (Enter as...). Both when absent. */
  demoRoles?: ('person' | 'admin')[];
  /** Path of the configuration file in the repository, used to propose changes. */
  configPath?: string;
  /** «owner/name» of the repository that publishes the site, and the file name of its workflow. */
  repository?: string | null;
  workflow?: string;
  /** How the instance is deployed, as one word: it decides what the administration says about credentials. */
  deployment?: string;
}
/** `uid`: the numeric id of the account (GitHub, GitLab, Gitea family) or a digest of its Microsoft Entra ids (Azure DevOps). */
export interface IndexAccount {
  platform: string;
  host?: string;
  login: string;
  uid?: string;
}
export interface IndexRow {
  id: string;
  name: string;
  login?: string;
  commits: number;
  years: number[];
  demo?: boolean;
  accounts?: IndexAccount[];
}
export interface PersonFile {
  v: 1;
  id: string;
  name: string;
  login?: string;
  current: string;
  bundles: Record<string, WrappedBundle>;
  /** The light file of the site it was read from (none after an update in the browser). */ light?: LightPerson;
  /** Only in an encrypted file (`admin_by_link`): its personal link also administers. */ admin?: true;
  /** Only in an encrypted file: an administrator who has no Wrapped. */ noWrapped?: true;
  /** Loads the Wrapped of a published year into `bundles`, the first time it is asked for. Absent after an update in the browser, which has them all. */ load?: (
    key: string,
  ) => Promise<WrappedBundle>;
  /** Opens one of the hidden years listed in `light.preview`. */ loadPreview?: (ref: {
    file: string;
  }) => Promise<WrappedBundle>;
}
export interface SummaryRow {
  id: string;
  name: string;
  login?: string;
  status: 'activa' | 'pasada' | 'puntual';
  first: string | null;
  last: string | null;
  prs: number;
  reviews: number;
  repos: Record<string, { commits: number; additions: number; deletions: number; months: Record<string, number> }>;
}
