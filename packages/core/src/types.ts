/** Types shared by all the packages. It is all plain data, serialisable to JSON. */

/** Platform of an account: any of the catalogue (see `PLATFORMS`). */
export type Platform = string;

export interface Account {
  platform: Platform;
  /** Instance, for example gitlab.fbr.group. Empty for github.com. */
  host?: string;
  login: string;
  /** GitHub, GitLab and the Gitea family: numeric identifier of the account. Set here, it does not change between builds. */
  id?: string;
  /** Azure DevOps only: tenant (`tid`) and object (`oid`) of Microsoft Entra ID, used to sign in. They are not published. */
  tenant?: string;
  subject?: string;
}

export interface Person {
  id: string;
  name: string;
  accounts: Account[];
  /** Alternative names or users they appear with in commits without an account. */
  aliases?: string[];
  /** Preferred language, for example "es". */
  lang?: string;
}

export interface CommitEvent {
  repo: string;
  sha: string;
  /** ISO 8601 in UTC. */
  date: string;
  additions: number;
  deletions: number;
  files: number;
  message: string;
  /** Lines added per language, when known exactly. */
  langs?: Record<string, number>;
  merge?: boolean;
}

export interface PullEvent {
  repo: string;
  number: number;
  createdAt: string;
  mergedAt?: string | null;
  closedAt?: string | null;
  state: 'open' | 'merged' | 'closed';
  additions: number;
  deletions: number;
  /** Users who reviewed this change. */
  reviewers: string[];
  firstReviewAt?: string | null;
}

export interface ReviewEvent {
  repo: string;
  pr: number;
  date: string;
  state: string;
  /** User who authored the reviewed change. */
  author: string;
}

export interface IssueEvent {
  repo: string;
  number: number;
  createdAt: string;
  closedAt?: string | null;
}

export interface PipelineEvent {
  repo: string;
  date: string;
  status: 'success' | 'failed' | 'other';
  durationSec?: number;
  /** True if this pipeline brought back green after a broken one. */
  fixed?: boolean;
}

export interface PersonEvents {
  commits: CommitEvent[];
  pulls: PullEvent[];
  reviews: ReviewEvent[];
  issues: IssueEvent[];
  pipelines: PipelineEvent[];
  /** Additional data brought by the modules, by module identifier. Plain JSON. */
  ext?: Record<string, unknown>;
  /** Says that the lines per language are an estimate. */
  langsEstimated?: boolean;
}

export const emptyEvents = (): PersonEvents => ({
  commits: [],
  pulls: [],
  reviews: [],
  issues: [],
  pipelines: [],
  ext: {},
});

export type PeriodMode =
  | 'calendar-year'
  | 'rolling-12-months'
  | 'half-year'
  | 'quarter'
  | 'three-years'
  | 'custom';

export interface PeriodConfig {
  mode: PeriodMode;
  year?: number;
  /** MM-DD, only with mode custom. */
  start?: string;
  months?: number;
  compare_previous?: boolean;
  /** MM-DD from which the new year is the current one (“calendar-year” without “year”). 02-01 by default. */
  rollover?: string;
}

export interface ResolvedPeriod {
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
  months: number;
  label: string;
}
