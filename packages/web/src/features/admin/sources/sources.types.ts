export interface Repos {
  include?: string[];
  exclude?: string[];
  archived?: boolean;
  forks?: boolean;
  branches?: 'all' | 'default';
}

export type SourceEntry = { type: string; repos?: Repos } & Record<string, unknown>;
