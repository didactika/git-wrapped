import type { Person, WrappedBundle, DesignChoice } from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect/node';
import type { AppTokens } from '../../access/app-token.types';
import type { identify } from '../../access/identity';
import type { Synced } from '../../archive';
import type { SummaryRow } from '../../archive/summary.types';
import type { Shown, WriteOptions } from '../pipeline.types';

/** What the stages of writing a site share, decided before any file is written. */
export interface SiteContext {
  o: WriteOptions;
  /** The data folder of the site. */
  data: string;
  /** The files written so far, relative to the site. */
  files: string[];
  shown: Shown;
  /** Master secret; empty on an open site. */
  master: string;
  /** Prefix of what keys and file names derive from. */
  domain: string;
  synced: Synced | undefined;
  everybody: Assembled[];
  providers: NonNullable<ReturnType<typeof import('../../access/auth').publicAuth>['providers']>;
  known: Person['accounts'];
  tokens: AppTokens;
  who: Awaited<ReturnType<typeof identify>> | undefined;
  designs: Record<string, DesignChoice>;
}

export interface IndexRow {
  id: string;
  name: string;
  login?: string;
  accounts?: { platform: string; host?: string; login: string; uid?: string }[];
  commits: number;
  years: number[];
  demo?: boolean;
}

/** What writing the files of the people leaves for the stages after it. */
export interface PeopleWritten {
  keys: Record<string, { file: string; key: string; link?: string }>;
  index: IndexRow[];
  workerPeople: { accounts: Person['accounts']; file: string; key: string }[];
  summary: SummaryRow[];
  /** Who administers with the personal link alone (`admin_by_link`). */
  linkAdmins: { id: string; file: string; key: string }[];
  /** The figures of each person for the previews of the administration of an encrypted instance. */
  adminStats: {
    id: string;
    name: string;
    stats: WrappedBundle['stats'];
    slides: WrappedBundle['slides'];
    commits: number;
  }[];
  /** The size of each light file, to give the one of an administrator without a Wrapped a size like the others. */
  sizes: number[];
  previews: number;
}
