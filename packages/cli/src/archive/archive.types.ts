import type { DesignChoice, ArchivedYear, ResolvedPeriod, RulePack, WrappedConfig } from '@git-wrapped/core';
import type { Assembled } from '@git-wrapped/collect/node';
import type { Entry, Kept } from './archive.schema';

export type Rebuild = 'all' | number[];

export interface Archive {
  dir: string;
  entries: Map<string, Entry>;
  /** It was written where everyone can read it, or there was nothing yet. */
  public: boolean;
  master: string;
  /** Files of the folder as they were read, by entry. */
  files: Map<string, string>;
  /** Entries to write again: all of them after a change of key or when encryption is turned on. */
  dirty: Set<string>;
  rewrite: boolean;
  /** The design recorded for each year. */
  designs: Record<string, DesignChoice>;
}

export interface SyncOptions {
  cfg: WrappedConfig;
  pack: RulePack;
  now: Date;
  log: (m: string) => void;
  assembled: Assembled[];
  rebuild?: Rebuild;
  force?: boolean;
  forget?: string;
  /** Keep only the years `shown` says: the archive can be read by anyone. */
  publicOnly: boolean;
  shown: (year: number) => boolean;
  /** Something that counts in the figures could not be read from the sources. */
  incomplete?: boolean;
  /** The years a person has something in, according to what was read. */
  periods: (a: Assembled) => ResolvedPeriod[];
  compute: (a: Assembled, period: ResolvedPeriod) => Kept;
}

export interface Synced {
  /** The people of the sources and, with them, those only the archive still knows. */
  people: Assembled[];
  /** Archived years of each person, which replace whatever the sources give. */
  kept: Map<string, Map<number, Kept>>;
  state: ArchivedYear[];
  save: () => Promise<void>;
}
