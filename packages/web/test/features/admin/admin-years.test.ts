import { describe, expect, it } from 'vitest';
import type { YearsContext } from '@git-wrapped/core';
import {
  canPublish,
  firstAutomatic,
  hideAll,
  listedYears,
  modeOf,
  readRule,
  setAutomatic,
  setMode,
  setYear,
  stateOf,
  yearsValue,
} from '../../../src/features/admin/years/years';
import type { YearsKey } from '../../../src/features/admin/years/years.types';

const c: YearsContext = { now: new Date('2027-03-10T12:00:00Z'), timezone: 'UTC', publishOn: '12-01' };
const years = [2027, 2026, 2025, 2024, 2023];
const published = (r: YearsKey) => years.filter((y) => stateOf(r, y, c) === 'published');
/** No year is at the same time enabled and closed. */
const coherent = (r: YearsKey) =>
  expect(Array.isArray(r.open) ? r.open.filter((y) => r.closed?.includes(y)) : []).toEqual([]);

describe('the published years in the administration', () => {
  it('reads a file without the key as every year published', () => {
    expect(readRule(undefined)).toEqual({ open: 'all' });
    expect(published(readRule(undefined))).toEqual(years);
    expect(modeOf(readRule({}))).toBe('chosen');
  });

  it('tells apart published, scheduled, closed and hidden', () => {
    const r: YearsKey = { open: [2024], automatic_from: 2027, closed: [2023] };
    expect(years.map((y) => stateOf(r, y, c))).toEqual(['scheduled', 'hidden', 'hidden', 'published', 'closed']);
  });

  it('publishes and withdraws one year under each rule without contradictions', () => {
    const rules: YearsKey[] = [
      { open: 'all' },
      { open: { from: 2024 } },
      { open: { last: 2 } },
      { open: [2024, 2026] },
      { open: [], automatic_from: 2024 },
    ];
    for (const r of rules)
      for (const y of years) {
        const off = setYear(r, y, false, c);
        coherent(off);
        expect(['closed', 'hidden']).toContain(stateOf(off, y, c));
        if (!canPublish(off, y, c)) continue;
        const on = setYear(off, y, true, c);
        coherent(on);
        expect(['published', 'scheduled']).toContain(stateOf(on, y, c));
        for (const other of years) if (other !== y) expect(stateOf(on, other, c)).toBe(stateOf(r, other, c));
      }
  });

  it('cannot publish a year the rule does not reach', () => {
    expect(canPublish({ open: { from: 2025 } }, 2023, c)).toBe(false);
    expect(canPublish({ open: { last: 1 } }, 2023, c)).toBe(false);
    expect(canPublish({ open: [] }, 2023, c)).toBe(true);
    expect(canPublish({ open: 'all', closed: [2023] }, 2023, c)).toBe(true);
  });

  it('closes a year that would open by itself and reopens it', () => {
    const r: YearsKey = { open: [], automatic_from: 2027 };
    const off = setYear(r, 2027, false, c);
    expect(off).toEqual({ open: [], automatic_from: 2027, closed: [2027] });
    expect(setYear(off, 2027, true, c)).toEqual(r);
  });

  it('keeps what was published when the way of choosing changes', () => {
    const chosen = setMode({ open: { from: 2025 }, closed: [2026] }, 'chosen', years, c);
    expect(chosen).toEqual({ open: [2025, 2027], closed: [2026] });
    expect(setMode({ open: [2024, 2025] }, 'from', years, c)).toEqual({ open: { from: 2024 } });
    expect(setMode({ open: [2024, 2025] }, 'last', years, c)).toEqual({ open: { last: 2 } });
    expect(setMode({ open: [] }, 'all', years, c)).toEqual({ open: 'all' });
  });

  it('starts the automatic publication on the first day of generation still to come', () => {
    expect(firstAutomatic(c)).toBe(2027);
    expect(firstAutomatic({ ...c, now: new Date('2027-12-01T00:00:00Z') })).toBe(2028);
    expect(firstAutomatic({ ...c, publishOn: null })).toBe(2027);
    expect(setAutomatic({ open: [], automatic_from: 2027, closed: [2025] }, null)).toEqual({
      open: [],
      closed: [2025],
    });
  });

  it('hides every published year and leaves the following ones as they were', () => {
    // Automatic opening on: it starts again at the first year still to come, and the scheduled one is not withdrawn.
    for (const r of [
      { open: 'all' },
      { open: [2024], automatic_from: 2024 },
      { open: { from: 2023 }, automatic_from: 2027 },
    ] as YearsKey[]) {
      const off = hideAll(r, c);
      expect(off).toEqual({ open: [], automatic_from: 2027 });
      expect(published(off)).toEqual([]);
      expect(stateOf(off, 2027, c)).toBe('scheduled');
    }
    // A year closed before its day stays closed.
    expect(hideAll({ open: [2024], automatic_from: 2027, closed: [2025, 2028] }, c)).toEqual({
      open: [],
      automatic_from: 2027,
      closed: [2028],
    });
    // Automatic opening off: it stays off.
    const off = hideAll({ open: { last: 3 }, closed: [2025] }, c);
    expect(off).toEqual({ open: [] });
    expect(published(off)).toEqual([]);
    expect(off.automatic_from).toBeUndefined();
  });

  it('writes what the file had when nothing changes', () => {
    expect(yearsValue({ open: 'all' }, undefined)).toBeUndefined();
    const base = { open: [2025, 2024], closed: [] };
    expect(yearsValue({ open: [2025, 2024] }, base)).toBe(base);
    expect(yearsValue({ open: [2025] }, base)).toEqual({ open: [2025] });
  });

  it('lists the years with activity, those the rule names, the current one and, on request, earlier ones', () => {
    expect(listedYears([2024], [{ open: { from: 2020 }, closed: [2022] }], c)).toEqual([2027, 2024, 2022, 2020]);
    expect(listedYears([], [{ open: [] }], c, 2)).toEqual([2027, 2026, 2025]);
  });
});

describe('the designs in the key of the years', () => {
  const designs = { 2025: { id: 'classic', palette: 1 } };

  it('keeps them through every choice of years', () => {
    const r: YearsKey = { open: [2025], designs, design_seed: 's' };
    for (const next of [
      setMode(r, 'all', years, c),
      setAutomatic(r, 2027),
      setAutomatic(r, null),
      hideAll(r, c),
      setYear(r, 2024, true, c),
    ]) {
      expect(next.designs).toEqual(designs);
      expect(next.design_seed).toBe('s');
    }
  });

  it('writes a design chosen when nothing else changes', () => {
    const next: YearsKey = { open: 'all', designs };
    expect(yearsValue(next, undefined)).toBe(next);
    expect(yearsValue({ open: 'all', designs }, { designs })).toEqual({ designs });
  });
});
