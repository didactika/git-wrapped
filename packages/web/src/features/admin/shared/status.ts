/*
 * The three states of a person: their order, their icon and their colour, so that the table, the filter, the dashboard and the
 * detail panel say the same thing in the same way. The collector decides the state (`summarize` in the cli package); the two
 * limits here only explain it, and a test keeps them equal to the collector's.
 */
import type { IconName } from '../../../ui/icons';
import type { SummaryRow } from '../../../data/site.types';

export type Status = SummaryRow['status'];
export const STATUSES: readonly Status[] = ['activa', 'pasada', 'puntual'];
/** Up to this many commits in the history the site reads, merges included, a person has «few commits». */
export const FEW_COMMITS = 30;
/** With more than that, a person is active while the last commit is this many days old or fewer when the data is collected. */
export const ACTIVE_DAYS = 120;
export const STATUS_LOOK: Record<Status, { tone: 'success' | 'secondary' | 'info'; icon: IconName }> = {
  activa: { tone: 'success', icon: 'activity' },
  pasada: { tone: 'secondary', icon: 'pause' },
  puntual: { tone: 'info', icon: 'commit' },
};
/** Position of a state in the lists; people without a summary go last. */
export const statusRank = (s: Status | null): number => (s ? STATUSES.indexOf(s) : STATUSES.length);
