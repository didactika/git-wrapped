import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { missingKeys, type Dict } from '@git-wrapped/core';
import { SCREENS, slideDef as screenDef } from '../../src/story/screens';
import classic from '../../src/story/designs/classic/screens';
import { SLIDES } from '@git-wrapped/core';

const SLIDE_DEFS = SCREENS.map((d) => screenDef(d.id, classic)!);

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'src', 'locales');
const dicts: Record<string, Dict> = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')))
  dicts[f.replace('.json', '')] = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Dict;
// The administration area keeps its texts in locales/admin/<code>.json.
const adminDir = join(dir, 'admin');
const adminOnly: Record<string, Dict> = {};
if (existsSync(adminDir))
  for (const f of readdirSync(adminDir)) {
    const code = f.replace('.json', '');
    adminOnly[code] = JSON.parse(readFileSync(join(adminDir, f), 'utf8')) as Dict;
    dicts[code] = { ...(dicts[code] ?? {}), ...adminOnly[code] };
  }

describe('idiomas de la web', () => {
  it('every language has all the English strings', () => {
    for (const lang of Object.keys(dicts)) expect(missingKeys(dicts, lang), `faltan en ${lang}`).toEqual([]);
  });
  it('there are no strings beyond the English ones', () => {
    const en = new Set(Object.keys(dicts.en as Dict));
    for (const lang of Object.keys(dicts))
      expect(
        Object.keys(dicts[lang] as Dict).filter((k) => !en.has(k)),
        `sobran en ${lang}`,
      ).toEqual([]);
  });
  it('every screen of the registry has a definition and a translated title', () => {
    const ids = SLIDE_DEFS.map((d) => d.id);
    for (const s of SLIDES) {
      expect(ids, s.id).toContain(s.id);
      expect((dicts.en as Dict)[`slide.${s.id}`], s.id).toBeTruthy();
    }
  });
  it('the strings of the administration area keep their placeholders', () => {
    const holders = (s: string) =>
      [...s.matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort()
        .join();
    for (const [k, v] of Object.entries(adminOnly.en as Dict))
      expect(holders((adminOnly.es as Dict)[k] ?? ''), k).toBe(holders(v));
  });
});

describe('texts used by the administration area', () => {
  const src = join(dir, '..');
  const files = ['features/admin', 'ui'].flatMap((d) =>
    (readdirSync(join(src, d), { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f))
      .map((f) => join(src, d, f)),
  );
  const used = new Set<string>();
  for (const f of files)
    for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([\w.-]+)'/g)) used.add(m[1] as string);
  it('every literal key exists in English and in Spanish', () => {
    const missing = [...used].filter((k) => !(k in (dicts.en as Dict)) && !(`${k}_other` in (dicts.en as Dict)));
    expect(missing).toEqual([]);
  });
  const families: Record<string, string[]> = {
    'adm.nav': ['dashboard', 'people', 'data', 'settings', 'studio', 'signin', 'sync', 'changes'],
    'adm.group': ['overview', 'team', 'wrapped', 'access', 'operations'],
    'adm.note': [
      'demo',
      'noProviders',
      'noKeyProxy',
      'staleSync',
      'noRepo',
      'noSummary',
      'noPeople',
      'unreadableConfig',
    ],
    'adm.acct.err': ['empty', 'format', 'host'],
    'adm.rule.err': ['id', 'idTaken', 'name', 'condition', 'number', 'icon', 'score', 'weight', 'emblem', 'color'],
    'adm.op': ['gte', 'gt', 'lte', 'lt', 'eq'],
    'adm.period.hint': ['calendar-year', 'rolling-12-months', 'half-year', 'quarter', 'three-years', 'custom'],
    'adm.sync.stage': ['queued', 'running', 'success', 'failed', 'cancelled'],
    'adm.sync.runsErr': ['unauthorized', 'forbidden', 'notfound', 'network', 'other'],
    'adm.studio.o': ['builtin', 'custom', 'override'],
    'adm.trivia': [
      'palindrome',
      'sunday',
      'newYear',
      'christmas',
      'newYearsEve',
      'perseids',
      'sameSecond',
      'oneLineFix',
    ],
    'adm.data.repos': ['all', 'in', 'out'],
  };
  it('the families of dynamic keys are complete', () => {
    const miss: string[] = [];
    for (const [p, ids] of Object.entries(families))
      for (const id of ids)
        for (const k of p === 'adm.note'
          ? (id === 'demo' ? ['title', 'text'] : ['title', 'text', 'action']).map((x) => `${p}.${id}.${x}`)
          : [`${p}.${id}`])
          if (!((dicts.es as Dict)[k] && (dicts.en as Dict)[k])) miss.push(k);
    expect(miss).toEqual([]);
  });
  it('every metric of the rules has a name', async () => {
    const { METRICS } = await import('@git-wrapped/core');
    expect(
      Object.keys(METRICS).filter(
        (m) => !(dicts.en as Dict)[`adm.metric.${m}`] || !(dicts.es as Dict)[`adm.metric.${m}`],
      ),
    ).toEqual([]);
  });
});
