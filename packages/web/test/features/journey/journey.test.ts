import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK, DEMO_PERSONA, buildBundle, resolvePeriod, syntheticEvents } from '@git-wrapped/core';
import { summarizeBundle, type YearSummary } from '../../../src/data/aggregate';
import { keyStep, seriesTable, speak, thin } from '../../../src/features/journey/lib/a11y';
import { brushRange, clampWin, moveEdge, panWin, pinchFactor, zoomWin } from '../../../src/features/journey/lib/brush';
import {
  bucketize,
  buildDays,
  calendarCells,
  isoOf,
  levelOf,
  levelThresholds,
  lastYearValues,
  monthsOfYear,
  movingAverage,
  ord,
  pickGranularity,
  rangeStats,
  topStreaks,
  visibleRange,
  weekdayOf,
} from '../../../src/features/journey/model/data';
import { areaPath, bandPath, linePath, stack } from '../../../src/features/journey/lib/path';
import { bisectLeft, compact, linear, nearestIndex, niceTicks } from '../../../src/features/journey/lib/scale';
import { fmtRange, timeTicks } from '../../../src/features/journey/lib/time';
import { tweenArrays, tweenMaps } from '../../../src/features/journey/lib/tween';
import {
  hoursOf,
  languageShift,
  languageStream,
  monthlyByYear,
  networkTop,
  repoStack,
} from '../../../src/features/journey/model/years';

const NOW = new Date('2026-12-28T10:00:00Z');
function demoYears(): YearSummary[] {
  const events = syntheticEvents(3, DEMO_PERSONA, '2023-01-01', '2026-12-31');
  return [2023, 2024, 2025, 2026].map((y) => {
    const period = resolvePeriod({ mode: 'calendar-year', year: y }, NOW);
    const b = buildBundle({
      person: { id: 'demo', name: 'Demo', login: 'demo' },
      events,
      period,
      tz: 'UTC',
      me: [],
      pack: DEFAULT_PACK,
      now: NOW,
    });
    return summarizeBundle(String(y), b);
  });
}
const all = (l: YearSummary[]) => new Set(l.map((y) => y.key));

describe('escalas', () => {
  it('the axes have round ticks that cover the data', () => {
    for (const [lo, hi] of [
      [0, 7],
      [0, 1724],
      [0, 0.4],
      [0, 99999],
      [3, 3],
    ] as const) {
      const t = niceTicks(lo, hi, 5);
      expect(t.min).toBeLessThanOrEqual(lo);
      expect(t.max).toBeGreaterThanOrEqual(hi);
      expect(t.ticks.length).toBeGreaterThanOrEqual(2);
      expect(t.ticks.length).toBeLessThanOrEqual(9);
      const step = t.step;
      expect(/^[125]$/.test(String(step / 10 ** Math.floor(Math.log10(step))))).toBe(true);
    }
    expect(niceTicks(0, 0).ticks).toEqual([0, 1]);
    expect(niceTicks(0, 7, 4).ticks).toEqual([0, 5, 10]);
    expect(niceTicks(-30, 80, 4).ticks).toContain(0);
  });
  it('linear va y vuelve', () => {
    const f = linear(10, 20, 0, 100);
    expect(f(15)).toBe(50);
    expect(f.invert(25)).toBe(12.5);
    expect(linear(5, 5, 0, 10)(5)).toBe(0);
  });
  it('finds the nearest element', () => {
    expect(bisectLeft([1, 3, 5], 3)).toBe(1);
    expect(nearestIndex([1, 3, 5], 4.1)).toBe(2);
    expect(nearestIndex([1, 3, 5], 2)).toBe(0);
    expect(nearestIndex([], 2)).toBe(-1);
  });
  it('abbreviates large numbers by language', () => {
    expect(compact(950, 'en')).toBe('950');
    expect(compact(12400, 'en')).toBe('12.4K');
    expect(compact(1500000, 'en')).toMatch(/1\.5M/);
  });
});

describe('days, weeks and months', () => {
  it('dates go and come back and Monday is day 0', () => {
    expect(isoOf(ord('2025-03-04'))).toBe('2025-03-04');
    expect(weekdayOf(ord('2024-01-01'))).toBe(0);
    expect(weekdayOf(ord('2024-01-07'))).toBe(6);
    expect(ord('2024-03-01') - ord('2024-02-01')).toBe(29);
  });
  const l = demoYears();
  it('the calendar of the demo years adds up the commits of each year', () => {
    for (const y of l) {
      const sum = Object.values(y.days).reduce((a, b) => a + b, 0);
      expect(sum).toBeGreaterThan(0);
      expect(sum).toBeLessThanOrEqual(y.commits);
      expect(Object.keys(y.days).length).toBe(y.activeDays);
    }
  });
  it('the buckets add up to the same as the days, whatever the detail', () => {
    const ds = buildDays(l, all(l));
    const total = ds.counts.reduce((a, b) => a + b, 0);
    for (const g of ['day', 'week', 'month'] as const) {
      const b = bucketize(ds, g);
      expect(b.reduce((a, x) => a + x.value, 0)).toBe(total);
      expect(b[0]!.a).toBe(ds.start);
      expect(b[b.length - 1]!.b).toBe(ds.start + ds.counts.length);
      for (let i = 1; i < b.length; i++) expect(b[i]!.a).toBe(b[i - 1]!.b);
    }
    for (const x of bucketize(ds, 'week').slice(1, -1)) {
      expect(x.b - x.a).toBe(7);
      expect(weekdayOf(x.a)).toBe(0);
    }
    for (const x of bucketize(ds, 'month')) expect(isoOf(x.a).slice(8)).toMatch(/^(01|\d\d)$/);
  });
  it('a year that is not chosen stays out of the buckets and the figures', () => {
    const ds = buildDays(l, new Set(['2023', '2025']));
    const months = bucketize(ds, 'month');
    expect(months.filter((m) => !m.included).length).toBe(24);
    expect(months.filter((m) => !m.included).every((m) => m.value === 0)).toBe(true);
    const st = rangeStats(ds, ds.start, ds.start + ds.counts.length - 1);
    expect(st.days).toBe(365 * 2);
    expect(st.commits).toBe(
      Object.values(l[0]!.days).reduce((a, b) => a + b, 0) + Object.values(l[2]!.days).reduce((a, b) => a + b, 0),
    );
  });
  it('chooses the detail by the available width', () => {
    expect(pickGranularity(60, 800)).toBe('day');
    expect(pickGranularity(365, 800)).toBe('week');
    expect(pickGranularity(1460, 800)).toBe('month');
    expect(pickGranularity(365, 300)).toBe('month');
  });
  it('finds the visible buckets of a window', () => {
    const ds = buildDays(l, all(l));
    const w = bucketize(ds, 'week');
    const a = ord('2024-03-01');
    const b = ord('2024-04-01');
    const [i0, i1] = visibleRange(w, a, b);
    expect(w[i0]!.b).toBeGreaterThan(a);
    expect(w[i0 - 1]!.b).toBeLessThanOrEqual(a);
    expect(w[i1 - 1]!.a).toBeLessThan(b);
    expect(w[i1]!.a).toBeGreaterThanOrEqual(b);
  });
  it('the moving average respects gaps and the previous year lines up', () => {
    expect(movingAverage([0, 6, 0], [true, true, true], 3)).toEqual([3, 2, 3]);
    expect(movingAverage([1, 2, 3], [true, false, true], 3)).toEqual([1, null, 3]);
    const ds = buildDays(l, all(l));
    const m = bucketize(ds, 'month');
    const ly = lastYearValues(m, 'month');
    expect(ly.slice(0, 12).every((v) => v === null)).toBe(true);
    expect(ly[12]).toBe(m[0]!.value);
    const w = bucketize(ds, 'week');
    expect(lastYearValues(w, 'week')[60]).toBe(w[60 - 52]!.value);
  });
  it('encuentra rachas y cifras de un tramo', () => {
    const ds = { start: 100, counts: [1, 2, 0, 3, 1, 1, 0, 5], included: Array(8).fill(true) as boolean[] };
    expect(topStreaks(ds, 2)).toEqual([
      { a: 103, b: 105, len: 3 },
      { a: 100, b: 101, len: 2 },
    ]);
    const st = rangeStats(ds, 100, 107);
    expect(st.commits).toBe(13);
    expect(st.activeDays).toBe(6);
    expect(st.busiest).toEqual({ o: 107, n: 5 });
    expect(st.streak?.len).toBe(3);
    expect(rangeStats(ds, 103, 103).commits).toBe(3);
    expect(rangeStats(ds, 500, 600).commits).toBe(0);
  });
  it('the months of the year come from the days', () => {
    const y = l[1]!;
    const m = monthsOfYear(y);
    expect(m).toHaveLength(12);
    expect(m.every((v) => v !== null)).toBe(true);
    expect((m as number[]).reduce((a, b) => a + b, 0)).toBe(Object.values(y.days).reduce((a, b) => a + b, 0));
  });
  it('the calendar places each day in its column and row', () => {
    const c = calendarCells(l[1]!);
    expect(c.cells).toHaveLength(366);
    expect(c.cells[0]!.row).toBe(weekdayOf(ord('2024-01-01')));
    expect(c.cols).toBeGreaterThanOrEqual(53);
    expect(c.months).toHaveLength(12);
    const keys = new Set(c.cells.map((x) => `${x.col},${x.row}`));
    expect(keys.size).toBe(c.cells.length);
  });
  it('the heat map levels go from 0 to 4 by quartiles', () => {
    const t = levelThresholds([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(t).toHaveLength(3);
    expect(levelOf(0, t)).toBe(0);
    expect(levelOf(1, t)).toBe(1);
    expect(levelOf(8, t)).toBe(4);
    const lv = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => levelOf(n, t));
    expect([...lv].sort()).toEqual(lv);
  });
});

describe('window, zoom and selection', () => {
  const dom = { a: 0, b: 1000 };
  it('the window never leaves the domain nor loses its width', () => {
    expect(clampWin({ a: -50, b: 50 }, dom)).toEqual({ a: 0, b: 100 });
    expect(clampWin({ a: 950, b: 1050 }, dom)).toEqual({ a: 900, b: 1000 });
    expect(clampWin({ a: -10, b: 5000 }, dom)).toEqual(dom);
  });
  it('zoom keeps the point under the cursor still', () => {
    const w = { a: 200, b: 600 };
    const z = zoomWin(w, dom, 0.25, 2);
    expect(z.b - z.a).toBe(200);
    expect(z.a + (z.b - z.a) * 0.25).toBeCloseTo(w.a + (w.b - w.a) * 0.25, 5);
    expect(zoomWin({ a: 0, b: 1000 }, dom, 0.5, 0.5)).toEqual(dom);
    expect(zoomWin(w, dom, 0.5, 1000).b - zoomWin(w, dom, 0.5, 1000).a).toBe(7);
  });
  it('moves the window by fractions of its width', () => {
    expect(panWin({ a: 100, b: 300 }, dom, 0.5)).toEqual({ a: 200, b: 400 });
    expect(panWin({ a: 0, b: 200 }, dom, -1)).toEqual({ a: 0, b: 200 });
  });
  it('dragging gives a run of whole days, in order and inside the window; a short drag is a click', () => {
    const inv = linear(0, 100, 40, 540).invert;
    const win = { a: 0, b: 100 };
    expect(brushRange(240, 140, inv, win)).toEqual({ a: 20, b: 40 });
    expect(brushRange(100, 102, inv, win)).toBeNull();
    expect(brushRange(10, 900, inv, win)).toEqual({ a: 0, b: 100 });
    expect(brushRange(300, 303.5, inv, win, 1)).toEqual({ a: 52, b: 53 });
  });
  it('the edges of the browser do not cross and pinching gives a factor', () => {
    expect(moveEdge({ a: 100, b: 200 }, dom, 'a', 500)).toEqual({ a: 193, b: 200 });
    expect(moveEdge({ a: 100, b: 200 }, dom, 'b', 2000)).toEqual({ a: 100, b: 1000 });
    expect(pinchFactor(100, 200)).toBe(2);
    expect(pinchFactor(0, 5)).toBe(1);
  });
});

describe('interpolation', () => {
  it('blends maps with keys that appear and disappear', () => {
    const a = new Map([
      ['x', 10],
      ['y', 4],
    ]);
    const b = new Map([
      ['x', 20],
      ['z', 8],
    ]);
    const m = tweenMaps(a, b, 0.5);
    expect(m.get('x')).toBe(15);
    expect(m.get('y')).toBe(2);
    expect(m.get('z')).toBe(4);
    expect([...tweenMaps(a, b, 1).keys()].sort()).toEqual(['x', 'z']);
    expect(tweenMaps(a, b, 0).get('x')).toBe(10);
    expect(tweenArrays([0, 10], [10, 20, 30], 0.5)).toEqual([5, 15, 15]);
  });
});

describe('trazados', () => {
  it('a line breaks where data are missing and an area closes on its base', () => {
    expect(linePath([[0, 1], [1, 2], null, [3, 3], [4, 4]])).toBe('M0,1L1,2M3,3L4,4');
    expect(
      areaPath(
        [
          [0, 5],
          [10, 2],
        ],
        10,
      ),
    ).toBe('M0,10L0,5L10,2L10,10Z');
    expect(linePath([null])).toBe('');
  });
  it('the monotone curve does not leave the range of the data', () => {
    const pts: [number, number][] = [
      [0, 10],
      [1, 10],
      [2, 50],
      [3, 52],
      [4, 10],
    ];
    const nums = [...linePath(pts, 'monotone').matchAll(/C([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)/g)].flatMap((m) => [
      Number(m[2]),
      Number(m[4]),
    ]);
    expect(nums.length).toBeGreaterThan(0);
    for (const y of nums) {
      expect(y).toBeGreaterThanOrEqual(10);
      expect(y).toBeLessThanOrEqual(52);
    }
  });
  it('a band runs along the top edge and returns along the bottom one', () => {
    const p = bandPath(
      [
        [0, 0],
        [10, 0],
      ],
      [
        [0, 5],
        [10, 5],
      ],
      'linear',
    );
    expect(p).toBe('M0,0L10,0L10,5L0,5Z');
  });
  it('the stack adds up, normalises to 100 % or centres', () => {
    const s = [
      [1, 2],
      [3, 2],
    ];
    expect(stack(s, 'zero')).toEqual([
      [
        [0, 1],
        [0, 2],
      ],
      [
        [1, 4],
        [2, 4],
      ],
    ]);
    const e = stack(s, 'expand');
    expect(e[1]![0]![1]).toBe(1);
    expect(e[0]![1]![1]).toBe(0.5);
    const c = stack(s, 'silhouette');
    expect(c[0]![0]![0]).toBe(-2);
    expect(c[1]![0]![1]).toBe(2);
    expect(stack([], 'zero')).toEqual([]);
  });
});

describe('accessibility of the data', () => {
  it('the keys walk the points without going out', () => {
    expect(keyStep('ArrowRight', -1, 5)).toBe(0);
    expect(keyStep('ArrowLeft', -1, 5)).toBe(4);
    expect(keyStep('ArrowRight', 4, 5)).toBe(4);
    expect(keyStep('ArrowLeft', 0, 5)).toBe(0);
    expect(keyStep('Home', 3, 5)).toBe(0);
    expect(keyStep('End', 1, 5)).toBe(4);
    expect(keyStep('PageDown', 1, 50, 10)).toBe(11);
    expect(keyStep('a', 1, 5)).toBeNull();
    expect(keyStep('ArrowRight', 0, 0)).toBeNull();
  });
  it('what is announced leaves out what has no value; the table has one column per series', () => {
    expect(
      speak('mar', [
        { name: 'A', text: '3' },
        { name: 'B', text: null },
      ]),
    ).toBe('mar: A 3');
    const t = seriesTable('Mes', ['ene', 'feb'], [{ name: 'A', values: [1, null] }], (n) => `${n}!`);
    expect(t.head).toEqual(['Mes', 'A']);
    expect(t.rows).toEqual([
      ['ene', '1!'],
      ['feb', ''],
    ]);
    expect(
      thin(
        Array.from({ length: 1000 }, (_, i) => i),
        100,
      ).length,
    ).toBeLessThanOrEqual(100);
    expect(thin([1, 2, 3], 100)).toEqual([1, 2, 3]);
  });
});

describe('ejes de tiempo', () => {
  it('there are never more ticks than fit and the year ones are the main ones', () => {
    for (const span of [10, 60, 200, 400, 1500, 4000]) {
      const a = ord('2022-01-01');
      const t = timeTicks(a, a + span, 8, 'en');
      expect(t.length, `span ${span}`).toBeLessThanOrEqual(9);
      expect(t.length).toBeGreaterThanOrEqual(1);
      for (const k of t) {
        expect(k.o).toBeGreaterThanOrEqual(a);
        expect(k.o).toBeLessThan(a + span);
      }
    }
    expect(timeTicks(ord('2022-01-01'), ord('2026-01-01'), 8, 'en').every((k) => k.major)).toBe(true);
    expect(timeTicks(ord('2024-01-01'), ord('2024-12-31'), 12, 'en').find((k) => k.major)?.label).toBe('2024');
  });
  it('a range of days is written in the language', () => {
    expect(fmtRange(ord('2025-03-03'), ord('2025-03-09'), 'en')).toMatch(/Mar 3\s*[–-]\s*9,\s*2025/);
    expect(fmtRange(ord('2025-03-03'), ord('2025-03-09'), 'es')).toMatch(/3\s*[–-]\s*9/);
  });
});

describe('figures by year', () => {
  const l = demoYears();
  it('the months of each year and the hours come from the chosen years', () => {
    const m = monthlyByYear(l, new Set(['2024', '2026']));
    expect(m.map((x) => x.year)).toEqual(['2024', '2026']);
    const h = hoursOf(l, new Set(['2024']));
    expect(h).toHaveLength(24);
    expect(h.reduce((a, b) => a + b, 0)).toBe(l[1]!.hours.reduce((a, b) => a + b, 0));
  });
  it('languages group the rest and keep their totals', () => {
    const s = languageStream(l, all(l), 4, 'Other');
    expect(s.names.length).toBeLessThanOrEqual(5);
    expect(s.years).toHaveLength(4);
    for (let i = 0; i < 4; i++) {
      const sum = s.names.reduce((a, n) => a + (s.share[n] as number[])[i]!, 0);
      expect(sum).toBeCloseTo(
        l[i]!.langs.reduce((a, x) => a + x.pct, 0),
        4,
      );
      const lines = s.names.reduce((a, n) => a + (s.lines[n] as number[])[i]!, 0);
      expect(lines).toBe(l[i]!.langs.reduce((a, x) => a + x.lines, 0));
    }
  });
  it('repositories are filtered and summed by year', () => {
    const r = repoStack(l, all(l), new Set(), 3, 'Other');
    const tot = r.years.map((_, i) => r.names.reduce((a, n) => a + (r.values[n] as number[])[i]!, 0));
    expect(tot).toEqual(l.map((y) => y.repoList.reduce((a, x) => a + x.commits, 0)));
    const one = l[0]!.repoList[0]!.name;
    const f = repoStack(l, all(l), new Set([one]), 3, 'Other');
    expect(f.names).toEqual([one]);
  });
  it('the network of people adds up by years and sorts', () => {
    const n = networkTop(l, all(l), 3);
    expect(n.length).toBeLessThanOrEqual(3);
    for (let i = 1; i < n.length; i++) expect(n[i - 1]!.count).toBeGreaterThanOrEqual(n[i]!.count);
  });
  it('the change of languages between two years goes from largest to smallest', () => {
    const s = languageShift(l[0]!, l[3]!, 5);
    for (let i = 1; i < s.length; i++) expect(Math.abs(s[i - 1]!.delta)).toBeGreaterThanOrEqual(Math.abs(s[i]!.delta));
  });
});
