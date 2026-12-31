import type { IndexAccount } from '../../../data/site.types';
import type { Status } from '../shared/status.types';

export interface PersonRow {
  id: string;
  name: string;
  login: string;
  /** Null when the site publishes no summary of the person: nothing is assumed. */
  status: Status | null;
  first: string | null;
  last: string | null;
  prs: number;
  reviews: number;
  /** Commits in the range, and in the whole history. */
  commits: number;
  total: number;
  accounts: IndexAccount[];
  repos: { name: string; commits: number }[];
  byYear: Record<string, number>;
  /** Commits by month of the last twelve months of the range, for the small chart of the row. */
  spark: number[];
}

/** 'any', 'several', a platform, or a platform and its server (`gitea@git.example.com`). */
export type AccountKind = string;

export type Activity = 'any' | 'recent' | 'quiet';

export interface Filters {
  q: string;
  status: ReadonlySet<Status>;
  accounts: AccountKind;
  activity: Activity;
  repo: string | null;
  pending: 'any' | 'changed';
}

export type SortKey = 'name' | 'status' | 'commits' | 'repos' | 'last' | 'accounts';
