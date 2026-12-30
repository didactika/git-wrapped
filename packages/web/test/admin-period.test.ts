import { describe, expect, it } from 'vitest';
import en from '../src/locales/admin/en.json';
import es from '../src/locales/admin/es.json';
import { validateConfig } from '../src/admin/ops';
import { everyYear, historyClash, periodClash, PLAIN_ISSUES, sayIssue } from '../src/admin/period';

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
    expect(everyYear({ ...years, designs: { 2025: 'x' }, design_seed: 's' })).toEqual({ designs: { 2025: 'x' }, design_seed: 's' });
    expect(everyYear(undefined)).toBeUndefined();
  });

  it('leaves a valid configuration', () => {
    const base = 'title: x\ntimezone: Europe/Madrid\nsources: [{ type: github, org: a, token_env: T }]\n';
    expect(validateConfig(`${base}period: { mode: rolling-12-months }\nyears: { open: [2025] }\n`).map((i) => i.code)).toContain('years.mode');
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
