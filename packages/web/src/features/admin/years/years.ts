/**
 * The published years as the administration edits them: the `years` key of the configuration file. Every change goes through
 * these functions, so a year is never both enabled and closed, and what a row shows is what the build will do.
 */
import {
  dayOf,
  opensOn,
  yearAvailable,
  type DesignSetting,
  type YearsContext,
  type YearsRule,
} from '@git-wrapped/core';
import type { Mode, YearsKey } from './years.types';

export type YearState = 'published' | 'scheduled' | 'closed' | 'hidden';

/** What the file says. Without the key every year is published, the new ones included. */
export function readRule(value: unknown): YearsKey {
  if (!value || typeof value !== 'object') return { open: 'all' };
  const v = value as Partial<YearsKey>;
  const designs = {
    ...(v.designs ? { designs: v.designs } : {}),
    ...(v.design_seed ? { design_seed: v.design_seed } : {}),
  };
  // A key that only speaks of designs hides nothing, as in the build.
  const open =
    v.open ?? ((v.designs || v.design_seed) && v.automatic_from === undefined && !v.closed?.length ? 'all' : []);
  return {
    ...designs,
    open,
    ...(v.automatic_from !== undefined ? { automatic_from: v.automatic_from } : {}),
    ...(v.closed?.length ? { closed: v.closed } : {}),
  };
}

export const modeOf = ({ open }: YearsKey): Mode =>
  open === 'all' ? 'all' : Array.isArray(open) ? 'chosen' : 'last' in open ? 'last' : 'from';

const toCore = (r: YearsKey): YearsRule => ({ open: r.open, automaticFrom: r.automatic_from, closed: r.closed ?? [] });

export function stateOf(r: YearsKey, year: number, c: YearsContext): YearState {
  if (yearAvailable(toCore(r), year, c)) return 'published';
  if (r.closed?.includes(year)) return 'closed';
  return r.automatic_from !== undefined &&
    year >= r.automatic_from &&
    dayOf(c.now.toISOString(), c.timezone) < opensOn(year, c)
    ? 'scheduled'
    : 'hidden';
}

const isOn = (s: YearState) => s === 'published' || s === 'scheduled';
const sorted = (years: Iterable<number>): number[] => [...new Set(years)].sort((a, b) => a - b);
const withClosed = ({ closed: _, ...r }: YearsKey, closed: number[]): YearsKey => ({
  ...r,
  ...(closed.length ? { closed: sorted(closed) } : {}),
});

/** The rule with one year published or withdrawn. */
export function setYear(r: YearsKey, year: number, on: boolean, c: YearsContext): YearsKey {
  const others = (r.closed ?? []).filter((y) => y !== year);
  if (on) {
    const next = withClosed(r, others);
    return Array.isArray(next.open) && !isOn(stateOf(next, year, c))
      ? { ...next, open: sorted([...next.open, year]) }
      : next;
  }
  const next = withClosed(Array.isArray(r.open) ? { ...r, open: r.open.filter((y) => y !== year) } : r, others);
  return isOn(stateOf(next, year, c)) ? withClosed(next, [...others, year]) : next;
}

/** false for a year that the rule does not reach: publishing it takes another rule. */
export const canPublish = (r: YearsKey, year: number, c: YearsContext): boolean =>
  isOn(stateOf(setYear(r, year, true, c), year, c));

/** The same instance with another way of enabling years. `years` are those listed; the closed ones stay closed. */
export function setMode(r: YearsKey, mode: Mode, years: readonly number[], c: YearsContext): YearsKey {
  if (mode === modeOf(r)) return r;
  const published = sorted(years.filter((y) => stateOf(r, y, c) === 'published'));
  if (mode === 'chosen')
    return withClosed(
      { ...r, open: published },
      (r.closed ?? []).filter((y) => !published.includes(y)),
    );
  const open =
    mode === 'all'
      ? ('all' as const)
      : mode === 'last'
        ? { last: Math.max(1, published.length || 3) }
        : { from: published[0] ?? Math.min(...years) };
  return { ...r, open };
}

/** The first year whose day of generation has not come yet: where opening by itself starts. */
export function firstAutomatic(c: YearsContext): number {
  const today = dayOf(c.now.toISOString(), c.timezone);
  let year = Number(today.slice(0, 4)) - 1;
  while (opensOn(year, c) <= today) year++;
  return year;
}

export function setAutomatic({ automatic_from: _, ...r }: YearsKey, from: number | null): YearsKey {
  return { ...r, ...(from !== null ? { automatic_from: from } : {}) };
}

/** What the key says of the designs, which no choice of years touches. */
const looksOf = ({ designs, design_seed }: YearsKey): Partial<YearsKey> => ({
  ...(designs ? { designs } : {}),
  ...(design_seed ? { design_seed } : {}),
});

/**
 * Every published year withdrawn. Whether the following ones open by themselves stays as it is: when it does, it starts again
 * at the first year whose day has not come, so it does not publish anew what is being withdrawn. A scheduled year stays so.
 */
export function hideAll(r: YearsKey, c: YearsContext): YearsKey {
  const first = firstAutomatic(c);
  const from =
    modeOf(r) === 'all' || r.automatic_from !== undefined ? Math.max(r.automatic_from ?? first, first) : undefined;
  return withClosed(
    { ...looksOf(r), open: [], ...(from !== undefined ? { automatic_from: from } : {}) },
    (r.closed ?? []).filter((y) => from !== undefined && y >= from),
  );
}

const canonical = (r: YearsKey): string =>
  JSON.stringify([r.open, r.automatic_from ?? null, sorted(r.closed ?? []), r.designs ?? {}, r.design_seed ?? null]);

/** The value to write under `years`: that of the file when nothing changes, so that no change is left pending. */
export function yearsValue(next: YearsKey, base: unknown): unknown {
  return canonical(next) === canonical(readRule(base)) ? base : next;
}

/**
 * The key with the designs the years wear. A rule that publishes every year and nothing else leaves `open` out: the key then
 * only speaks of designs, which goes with any period.
 */
export function withDesigns(value: unknown, designs: Record<string, DesignSetting>): unknown {
  if (!Object.keys(designs).length) return value;
  const { open, ...rest } = readRule(value);
  return { ...(open === 'all' && rest.automatic_from === undefined && !rest.closed ? {} : { open }), ...rest, designs };
}

/** The years listed: those with activity, those the rule names and the current one; with `earlier`, more of them below. */
export function listedYears(
  known: readonly number[],
  rules: readonly YearsKey[],
  c: YearsContext,
  earlier = 0,
): number[] {
  const now = Number(dayOf(c.now.toISOString(), c.timezone).slice(0, 4));
  const named = rules.flatMap((r) => [
    ...(Array.isArray(r.open) ? r.open : typeof r.open === 'object' && 'from' in r.open ? [r.open.from] : []),
    ...(r.closed ?? []),
    ...(r.automatic_from !== undefined ? [r.automatic_from] : []),
  ]);
  const all = sorted([...known, ...named, now]);
  for (let i = 0; i < earlier; i++) all.unshift((all[0] as number) - 1);
  return all.reverse();
}
