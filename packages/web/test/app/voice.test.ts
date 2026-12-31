// The app speaks to people as "tú" in Spanish. This keeps a formal form from coming back and both languages in step.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Dict } from '@git-wrapped/core';

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'src', 'locales');
const read = (f: string): Dict => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Dict;
const sets = {
  site: { es: read('es.json'), en: read('en.json') },
  admin: { es: read('admin/es.json'), en: read('admin/en.json') },
};

/** "usted" and the verbs and pronouns that only its forms use. */
const FORMAL = /(?<![\p{L}])(usted(es)?|inténtelo|cuéntelo|déjelo|sepárelas|descárguela)(?![\p{L}])/iu;
/** Formal imperatives. Mid-sentence they are the same words as a third-person subjunctive, so only the start of a sentence counts. */
const FORMAL_ORDER =
  /(^|[.!?…]\s+|[¿¡«]|\{Tap\}\s)(Haga|Pulse|Elija|Arrastre|Use|Escriba|Compruebe|Revise|Seleccione|Cambie|Cierre|Inicie|Avise|Solicite|Mantenga|Abra|Pegue|Añada|Toque|Deje|Vuelva|Recargue|Copie|Actualice|Explore|Ejecute|Recalcule|Pida|Cuente|Recuerde|Introduzca)(?![\p{L}])/u;
/** "su" is also the formal "your", so every use has to be listed here with who it belongs to. */
const THIRD_PERSON: Record<string, string> = Object.fromEntries(
  Object.entries({
    'the bar, dot, day or number the text names': [
      's.clock.hint',
      's.print.hint',
      'd.day.inMonth',
      'jx.years.sub',
      'journey.note',
      'login.err.badLink.text',
    ],
    'the app, the browser or the site': [
      'pwa.mac.step3.hint',
      'pwa.fxa.lead',
      'share.err.copy',
      'share.err.share',
      'share.err.nofiles',
      'cfg.pr.doneText',
      'adm.note.noRepo.title',
      'adm.changes.noPrUnread',
      'adm.ed.languagesHint',
      'adm.studio.goneText',
    ],
    'other people, not the reader': [
      'adm.note.noProviders.text',
      'adm.people.lede',
      'adm.people.dupText',
      'adm.acct.err.owner',
      'adm.wiz.encrypted',
      'adm.merge.lede',
      'adm.ed.encryptHint',
      'adm.ed.encryptWarn',
    ],
    'a server or an organization': ['data.sources.text', 'adm.data.type.gitlab'],
  }).flatMap(([why, keys]) => keys.map((k) => [k, why])),
);
const holders = (s: string) =>
  [...s.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join();

describe.each(Object.entries(sets))('voice and parity of the %s texts', (_name, { es, en }) => {
  it('never addresses the reader as "usted"', () => {
    const formal = Object.entries(es).filter(
      ([k, v]) =>
        FORMAL.test(v) || FORMAL_ORDER.test(v) || (/(?<![\p{L}])sus?(?![\p{L}])/iu.test(v) && !(k in THIRD_PERSON)),
    );
    expect(formal).toEqual([]);
  });
  it('has the same keys in both languages', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });
  it('has the same placeholders in both languages', () => {
    for (const k of Object.keys(en)) expect(holders(es[k] ?? ''), k).toBe(holders(en[k] as string));
  });
});

it('every entry of the allow-list still says "su"', () => {
  const es = { ...sets.site.es, ...sets.admin.es };
  expect(Object.keys(THIRD_PERSON).filter((k) => !/(?<![\p{L}])sus?(?![\p{L}])/iu.test(es[k] ?? ''))).toEqual([]);
});
