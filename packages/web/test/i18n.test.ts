import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { missingKeys, type Dict } from '@git-wrapped/core';
import { SLIDE_DEFS } from '../src/story/slides';
import { SLIDES } from '@git-wrapped/core';

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'src', 'locales');
const dicts: Record<string, Dict> = {};
for (const f of readdirSync(dir)) dicts[f.replace('.json', '')] = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Dict;

describe('idiomas de la web', () => {
  it('cada idioma tiene todas las cadenas del inglés', () => {
    for (const lang of Object.keys(dicts)) expect(missingKeys(dicts, lang), `faltan en ${lang}`).toEqual([]);
  });
  it('no hay cadenas sobrantes respecto al inglés', () => {
    const en = new Set(Object.keys(dicts.en as Dict));
    for (const lang of Object.keys(dicts)) expect(Object.keys(dicts[lang] as Dict).filter((k) => !en.has(k)), `sobran en ${lang}`).toEqual([]);
  });
  it('toda pantalla del registro tiene definición y título traducido', () => {
    const ids = SLIDE_DEFS.map((d) => d.id);
    for (const s of SLIDES) { expect(ids, s.id).toContain(s.id); expect((dicts.en as Dict)[`slide.${s.id}`], s.id).toBeTruthy(); }
  });
});

