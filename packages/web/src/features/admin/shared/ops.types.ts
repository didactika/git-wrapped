import type { ConfigIssue, Op } from '@git-wrapped/core';

export type Issue = ConfigIssue;

/** A readable line-by-line comparison. Unchanged stretches far from a change are folded. */
export interface DiffLine {
  t: ' ' | '+' | '-' | '…';
  text: string;
  skipped?: number;
}

export interface History {
  past: Op[][];
  present: Op[];
  future: Op[][];
  stamp: { key: string; at: number } | null;
}
