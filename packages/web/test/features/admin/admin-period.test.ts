import { describe, expect, it } from 'vitest';
import en from '../../../src/locales/admin/en.json';
import es from '../../../src/locales/admin/es.json';
import { applyOps, validateConfig } from '../../../src/features/admin/shared/ops';
import { withDesigns } from '../../../src/features/admin/years/years';
import {
  everyYear,
  historyClash,
  periodClash,
  PLAIN_ISSUES,
  sayIssue,
} from '../../../src/features/admin/shared/period';

describe('settings that only work together', () => {
  const years = { open: [2025], automatic_from: 2027, closed: [2024] };

  it('holds a period that is not the calendar year while years are chosen', () => {
    expect(periodClash({ years }, 'rolling-12-months')).toBe('years.mode');
    expect(periodClash({ years }, 'calendar-year')).toBeNull();
    expect(periodClash({}, 'quarter')).toBeNull();
  });

  it('names what only the file can change before the years', () => {
    expect(periodClash({ years, notifications: {} }, 'quarter')).toBe('notify.mode');
    expect(periodClash({ years, archive: { dir: 'a' } }, 'quarter')).toBe('archive.mode');
    expect(historyClash({ archive: { dir: 'a' } }, 'period')).toBe('archive.mode');
    expect(historyClash({ archive: { dir: 'a' } }, 'all')).toBeNull();
    expect(historyClash({}, 'period')).toBeNull();
  });

  it('publishes every year and keeps whatever else the key says', () => {
    expect(everyYear(years)).toBeUndefined();
    expect(everyYear({ ...years, designs: { 2025: 'x' }, design_seed: 's' })).toEqual({
      designs: { 2025: 'x' },
      design_seed: 's',
    });
    expect(everyYear(undefined)).toBeUndefined();
  });

  it('leaves a valid configuration', () => {
    const base = 'title: x\ntimezone: Europe/Madrid\nsources: [{ type: github, org: a, token_env: T }]\n';
    expect(
      validateConfig(`${base}period: { mode: rolling-12-months }\nyears: { open: [2025] }\n`).map((i) => i.code),
    ).toContain('years.mode');
    expect(validateConfig(`${base}period: { mode: rolling-12-months }\n`)).toEqual([]);
  });

  it('says each clash in plain words in both languages', () => {
    for (const dict of [en, es] as Record<string, string>[]) {
      for (const code of Object.keys(PLAIN_ISSUES)) {
        const said = sayIssue({ path: 'x', code: code as never, params: {} }, (k) => dict[k] ?? k, 'en');
        expect(said).not.toBe(`adm.issue.${code}`);
        expect(said).not.toMatch(/_|\.mode|auth\.|config\./);
      }
    }
  });
});

describe('a key that only speaks of designs', () => {
  const base = 'title: x\ntimezone: Europe/Madrid\nsources: [{ type: github, org: a, token_env: T }]\n';
  const rolling = 'period: { mode: rolling-12-months }\n';
  const codes = (years: string) => validateConfig(`${base}${rolling}years: ${years}\n`).map((i) => i.code);

  it('goes with a period that chooses no years', () => {
    for (const years of [
      '{ designs: { "2026": classic } }',
      '{ design_seed: s }',
      '{ designs: { "2026": { id: classic, palette: 1 } }, design_seed: s }',
    ])
      expect(codes(years), years).toEqual([]);
    for (const years of [
      '{}',
      '{ open: all, design_seed: s }',
      '{ closed: [], design_seed: s }',
      '{ automatic_from: 2027, designs: { "2026": classic } }',
    ])
      expect(codes(years), years).toContain('years.mode');
    expect(periodClash({ years: { designs: { 2026: 'classic' }, design_seed: 's' } }, 'quarter')).toBeNull();
    expect(periodClash({ years: { open: 'all', designs: { 2026: 'classic' } } }, 'quarter')).toBe('years.mode');
    expect(periodClash({ years: {} }, 'quarter')).toBe('years.mode');
  });

  it('is what the panel saves after the Years page recorded the designs and the period turns rolling', () => {
    // The page records the designs while another year is withdrawn, and everything is published again.
    const recorded = withDesigns({ open: 'all' }, { 2026: { id: 'classic', palette: 1 } }) as Record<string, unknown>;
    expect(recorded).toEqual({ designs: { 2026: { id: 'classic', palette: 1 } } });
    expect(periodClash({ years: recorded }, 'rolling-12-months')).toBeNull();
    const file = applyOps(
      `${base}years: { open: [ 2025 ] }\n`,
      [
        { k: 'set', file: 'config', key: 'years', value: recorded },
        { k: 'set', file: 'config', key: 'period', value: { mode: 'rolling-12-months' } },
      ],
      'config',
    );
    expect(validateConfig(file)).toEqual([]);
    // With years chosen the panel publishes every one of them, and keeps the designs.
    const chosen = withDesigns({ open: [2025] }, { 2025: 'classic' });
    expect(chosen).toEqual({ open: [2025], designs: { 2025: 'classic' } });
    const kept = everyYear(chosen);
    expect(kept).toEqual({ designs: { 2025: 'classic' } });
    expect(validateConfig(`${base}${rolling}years: ${JSON.stringify(kept)}\n`)).toEqual([]);
  });
});
