import type { CspOptions } from '../site/harden.types';
import type {
  MessageLang,
  RulePack,
  PersonEvents,
  WrappedBundle,
  WrappedConfig,
  SourceStatus,
} from '@git-wrapped/core';
import type { Archive, Rebuild } from '../archive';
import type { CompiledModules } from '../modules';
import type { AppTokens } from '../access/app-token.types';
import type { Assembled, Notice } from '@git-wrapped/collect/node';

export type Log = (m: string) => void;
export interface Dataset {
  events: Map<string, PersonEvents>;
  names: Map<string, string>;
  unmatched: string[];
  /** What could not be read. Not published: summed up in the log. */
  notices?: Notice[];
  /** Numeric identifier the collection has already read, by account. Not cached: it is asked again. */
  ids?: Map<string, string>;
}

/** Data of the modules: person → period → module. */
export type ModuleDataByPeriod = Map<string, Map<string, Record<string, unknown>>>;

/** Whether a year is published; null when the configuration does not choose years, and every one is. */
export type Shown = ((year: number) => boolean) | null;

export interface PersonFile {
  v: 1;
  id: string;
  name: string;
  login?: string;
  current: string;
  bundles: Record<string, WrappedBundle>;
}

export interface WriteOptions {
  /** Credentials created during the build, which are not in the environment and cannot appear in the site either. */
  secrets?: Iterable<string>;
  /** The GitHub App access of the build, so as not to ask for another token when identifying accounts. */
  tokens?: AppTokens;
  /** The text of the configuration and rules files, which the administration of an encrypted instance reads. */
  texts?: { config: string; rules: string | null };
  /** The state of the credentials of each source, which the administration reads. */
  statuses?: SourceStatus[];
  /** Identifiers the collection has already read. */
  ids?: Map<string, string>;
  cfg: WrappedConfig;
  assembled: Assembled[];
  out: string;
  webDir?: string;
  now: Date;
  env: Record<string, string | undefined>;
  keysOut?: string;
  demoId?: string;
  pack?: RulePack;
  log: Log;
  /** Compiled modules: written into the site, they bring their screens. */
  modules?: CompiledModules | null;
  /** Data of the modules, by person and period (see `attachModuleData`). */
  moduleData?: ModuleDataByPeriod;
  /** The same about every year, hidden ones included, for the previews of the administrators. */
  previewData?: ModuleDataByPeriod;
  /** See `accountLabels`. */
  labels?: ReadonlyMap<string, string>;
  /** Content security policy of the site: extra origins and options. Those of `auth` in the configuration are added by themselves. */
  csp?: CspOptions;
  /** Language of the identity warnings; English if none is given. */
  lang?: MessageLang;
  /** To ask the providers for the identifier of accounts. Tests replace it. */
  fetch?: typeof fetch;
  /** The archive of closed years, already read, and what to do with it in this build. */
  archive?: {
    data: Archive;
    rebuild?: Rebuild;
    force?: boolean;
    forget?: string;
    publicOnly?: boolean;
    incomplete?: boolean;
  };
}

export interface BuildOptions {
  out: string;
  webDir?: string;
  cache?: string;
  fromCache?: boolean;
  keysOut?: string;
  env?: Record<string, string | undefined>;
  now?: Date;
  log?: Log;
  csp?: CspOptions;
  /** Where to leave the state of the credentials if the build fails because of one (the site that stays published). */
  statusFile?: string;
  /** Archived years to compute again, and whether to do it when that leaves less than the archive holds. */
  rebuild?: Rebuild;
  force?: boolean;
  /** Identifier of a person whose archived years are deleted. */
  forget?: string;
  /** Rejects an encrypted instance without WRAPPED_MASTER_KEY, instead of using a key that is not kept. */
  requireMasterKey?: boolean;
  /** Language of the warnings about the configuration. */
  lang?: MessageLang;
  /** Modules besides those of the configuration (paths or packages), for example those of the `modules` input of the Action. */
  modules?: string[];
  /** Working directory: module paths and their files are relative to it. By default, the current one. */
  cwd?: string;
  /** Replaces `fetch` in the requests to the providers. */
  fetch?: typeof fetch;
}
