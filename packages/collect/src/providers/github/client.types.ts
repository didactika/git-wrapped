import type { Fetch } from '../../shared/http';
import type { RequestOptions } from '../../shared/http.types';
import type { TokenProvider } from '../../shared/token.types';

export interface GitHubOptions extends RequestOptions {
  /** The token or, if it expires, the function that asks for it again. */
  token: string | TokenProvider;
  apiUrl?: string;
  graphqlUrl?: string;
  fetch?: Fetch;
}

export interface RepoInfo {
  owner: string;
  name: string;
  private: boolean;
  archived: boolean;
  fork: boolean;
}
export type Progress = (msg: string) => void;
export type Page = { hasNextPage: boolean; endCursor: string };

export interface CommitNode {
  oid: string;
  committedDate: string;
  authoredDate?: string;
  additions: number;
  deletions: number;
  changedFilesIfAvailable: number | null;
  message: string;
  parents: { totalCount: number; nodes?: { oid: string }[] };
  author: { name: string | null; user: { login: string } | null } | null;
}
export type Review = { author: { login: string } | null; submittedAt: string | null; state: string };
export type Pull = {
  number: number;
  createdAt: string;
  updatedAt?: string;
  mergedAt: string | null;
  closedAt: string | null;
  state: string;
  additions: number;
  deletions: number;
  author: { login: string } | null;
  headRefName?: string;
  headRefOid?: string;
  baseRefName?: string;
  headRepository?: { nameWithOwner: string } | null;
  reviews: { pageInfo?: Page; nodes: Review[] };
};
export type Issue = {
  number: number;
  createdAt: string;
  updatedAt?: string;
  closedAt: string | null;
  author: { login: string } | null;
};
