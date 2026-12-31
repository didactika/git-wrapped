/**
 * The settings that only work together with others: what a choice would clash with, so that it is held and explained before
 * anything invalid reaches the draft, and the sentences that stand in for the wording of the configuration file.
 */
import type { AdminPage } from '../../../app/route';
import { issueText } from './ops';
import type { Issue } from './ops.types';

/** The problems that name settings of the file: each one has a sentence of its own and the page where it is solved. */
export const PLAIN_ISSUES: Record<string, AdminPage> = {
  'years.mode': 'data',
  'years.both': 'data',
  'notify.mode': 'data',
  'archive.mode': 'data',
  'visibility.publicData': 'data',
  'links.noSignIn': 'signin',
  'links.adminByLink': 'signin',
};

export const isPlain = (i: Issue): boolean => Object.hasOwn(PLAIN_ISSUES, i.code);

export const sayIssue = (i: Issue, t: (key: string) => string, locale: string): string =>
  isPlain(i) ? t(`adm.issue.${i.code}`) : issueText(i, locale);

/** Whether `years` chooses years: a key that only speaks of designs goes with any period. */
function choosesYears(years: unknown): boolean {
  if (!years || typeof years !== 'object') return false;
  return (
    ['open', 'automatic_from', 'closed'].some((k) => k in years) || !('designs' in years || 'design_seed' in years)
  );
}

/** Why a period cannot be chosen with the rest of the configuration as it is. Notices and the archive are only set in the file. */
export function periodClash(
  config: Record<string, unknown>,
  mode: string,
): 'notify.mode' | 'archive.mode' | 'years.mode' | null {
  if (mode === 'calendar-year') return null;
  if (config.notifications) return 'notify.mode';
  if (config.archive) return 'archive.mode';
  return choosesYears(config.years) ? 'years.mode' : null;
}

/** The same for the history: an archive of years needs the whole of it. */
export const historyClash = (config: Record<string, unknown>, history: string): 'archive.mode' | null =>
  history !== 'all' && config.archive ? 'archive.mode' : null;

/** `years` with every year published: what chooses them goes, anything else it says stays. Nothing left, no key. */
export function everyYear(years: unknown): Record<string, unknown> | undefined {
  if (!years || typeof years !== 'object') return undefined;
  const { open: _open, automatic_from: _from, closed: _closed, ...rest } = years as Record<string, unknown>;
  return Object.keys(rest).length ? rest : undefined;
}
