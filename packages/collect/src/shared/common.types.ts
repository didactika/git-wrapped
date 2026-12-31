import type { PersonEvents } from '@git-wrapped/core';
import type { Fetch } from './http';
import type { RequestOptions } from './http.types';

export type Progress = (msg: string) => void;

/** Something that could not be read without preventing publication: summed up at the end of the collection. */
export interface Notice {
  /** The source, for example “GitHub acme”. */
  source: string;
  /** The repository or project, when the notice is about one. */
  repo?: string;
  /** What was being read: “commits”, “issues”… */
  step: string;
  reason: string;
  /** Leaves no figure out: an empty repository, a disabled feature, a name or an alias. */
  harmless?: boolean;
}
export type Warn = (n: Notice) => void;

export interface Step {
  source: string;
  repo?: string;
  step: string;
  warn?: Warn;
}

/** What every collector receives from the general configuration. */
export interface CollectContext extends RequestOptions {
  visibility: 'public' | 'all';
  /** Only events from this ISO date (when `history: period`). */
  since?: string;
  /** E-mail or name in lower case → user, from `people` (platforms whose commits carry no user). */
  aliases?: Map<string, string>;
  env: Record<string, string | undefined>;
  onProgress?: Progress;
  maxRepos?: number;
  /** Receives what could not be read. */
  warn?: Warn;
  fetch?: Fetch;
}

/** Normalised result of a source: events by account key, visible names and authors without an account. */
export interface CollectResult {
  events: Map<string, PersonEvents>;
  names: Map<string, string>;
  unmatched: Map<string, number>;
}

export interface ClientOptions extends RequestOptions {
  /** Base address of the API, for example `https://git.example.com/api/v1`. */
  base: string;
  headers: Record<string, string>;
  fetch?: Fetch;
}
