/** One execution of the publishing workflow, as GitHub reports it. */
export interface Run {
  id: number;
  number: number;
  status: string;
  conclusion: string | null;
  event: string;
  createdAt: string;
  updatedAt: string;
  url: string;
  actor: string | null;
}

export type Stage = 'queued' | 'running' | 'success' | 'failed' | 'cancelled';

export type RunsResult =
  { ok: true; runs: Run[] } | { ok: false; reason: 'unauthorized' | 'forbidden' | 'notfound' | 'network' | 'other' };
