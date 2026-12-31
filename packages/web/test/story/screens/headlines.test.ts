/** No two designs say the same headline on a screen: each one is written for its own world. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PACK,
  DEMO_PERSONA,
  buildBundle,
  createT,
  resolvePeriod,
  syntheticEvents,
  type Dict,
  type WrappedBundle,
} from '@git-wrapped/core';
import { DESIGNS, loadDesign } from '../../../src/story/designs';
import { figures, type Ctx } from '../../../src/story/shared/ctx';
import { SCREENS } from '../../../src/story/screens';

const src = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'src');
const loc = (l: string) => JSON.parse(readFileSync(join(src, 'locales', `${l}.json`), 'utf8')) as Dict;
const dicts = { en: loc('en'), es: loc('es') };

/** The classes the designs give their headlines. A new design adds its own here. */
const HEADLINE =
  /^(say|h2|mega|unit|ar-(say|title|unit)|bo-(h|you)|bp-(h|you)|cos-(say|unit|you)|mz-(hl|unit|lead)|po-(h|you)|tm-(h|unit|you)|tr-(h|mega|you)|vn-(say|title|unit|pre))$/;
const VOID = new Set(['br', 'img', 'input', 'wbr', 'hr']);
/** Data, not writing: what is left out before comparing. */
const DATA = 'zzdata';

/** The text of the headlines of a screen, without data, numbers, case or punctuation. */
function headlines(html: string): string {
  const out: string[] = [];
  let depth = 0;
  let inside = 0;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    const [, close, tag, attrs, self, text] = m;
    if (text !== undefined) {
      if (inside) out.push(text);
      continue;
    }
    if (self || VOID.has(tag!.toLowerCase())) continue;
    if (close) {
      if (inside === depth) {
        inside = 0;
        out.push('|');
      }
      depth--;
      continue;
    }
    depth++;
    const cls = /\sclass="([^"]*)"/.exec(attrs!)?.[1] ?? '';
    if (!inside && cls.split(/\s+/).some((c) => HEADLINE.test(c))) inside = depth;
  }
  return out
    .join(' ')
    .replace(new RegExp(`${DATA}\\w*`, 'g'), ' ')
    .replace(/[\d.,:;!?¡¿«»"'’…()·→%+−-]+/g, ' ')
    .replace(/[\s|]+/g, ' ')
    .trim()
    .toLowerCase();
}

let base: WrappedBundle | undefined;
function built(): WrappedBundle {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, new Date('2026-12-28T10:00:00Z'));
  const events = syntheticEvents(3, DEMO_PERSONA, '2024-01-01', '2026-12-31');
  return buildBundle({
    person: { id: 'x', name: DATA, login: DATA },
    events,
    period,
    tz: 'UTC',
    me: [],
    pack: DEFAULT_PACK,
    now: new Date('2026-12-28T10:00:00Z'),
  });
}
function bundle(change: (s: Record<string, any>, b: WrappedBundle) => void): WrappedBundle {
  const b = structuredClone((base ??= built()));
  const s = b.stats as unknown as Record<string, any>;
  s['code.languages'] = [
    { name: `${DATA}a`, pct: 60 },
    { name: `${DATA}b`, pct: 30 },
  ];
  s['text.words'] = [
    { word: `${DATA}w`, count: 9 },
    { word: `${DATA}v`, count: 5 },
  ];
  b.profile.archetype = { ...b.profile.archetype!, id: `${DATA}arch` };
  b.profile.modifier = `${DATA}mod`;
  change(s, b);
  return b;
}

/** The variants a headline may have: kind of hours, balance of reviews, and none, one or many of what is counted. */
const VARIANTS: [string, Parameters<typeof bundle>[0]][] = [
  [
    'many, owl, more reviews given',
    (s) => {
      s['rhythm.nightPct'] = 60;
      s['rhythm.dawnPct'] = 0;
      s['collab.reviewsGiven'] = 9;
      s['collab.reviewsReceived'] = 3;
    },
  ],
  [
    'lark, fewer reviews given',
    (s) => {
      s['rhythm.nightPct'] = 0;
      s['rhythm.dawnPct'] = 40;
      s['collab.reviewsGiven'] = 3;
      s['collab.reviewsReceived'] = 9;
    },
  ],
  [
    'day, as many reviews',
    (s) => {
      s['rhythm.nightPct'] = 5;
      s['rhythm.dawnPct'] = 5;
      s['collab.reviewsGiven'] = 4;
      s['collab.reviewsReceived'] = 4;
    },
  ],
  [
    'one, no badges',
    (s, b) => {
      s['volume.commits'] = 1;
      s['streak.longest'] = 1;
      s['volume.repos'] = 1;
      b.profile.badges = [];
    },
  ],
  [
    'one badge',
    (_s, b) => {
      b.profile.badges = b.profile.badges.slice(0, 1);
    },
  ],
];

/** Screen → headline → the designs that say it. */
async function said(
  lang: 'es' | 'en',
  change: Parameters<typeof bundle>[0],
): Promise<Map<string, Map<string, string[]>>> {
  const b = bundle(change);
  const all = new Map<string, Map<string, string[]>>(SCREENS.map((s) => [s.id, new Map()]));
  for (const d of DESIGNS) {
    const m = await loadDesign(d.id);
    const t = createT({ ...dicts, [lang]: { ...dicts[lang], ...m.texts[lang] } }, lang, 'en');
    const x: Ctx = { b, s: b.stats, ...figures(lang, t), locale: lang, name: DATA, design: d.id };
    for (const { id } of SCREENS) {
      const text = headlines(m.screens[id](x));
      if (text) all.get(id)!.set(text, [...(all.get(id)!.get(text) ?? []), d.id]);
    }
  }
  return all;
}

describe('the headlines of the designs', () => {
  for (const lang of ['es', 'en'] as const) {
    it(`no two designs share one (${lang})`, async () => {
      const shared = new Set<string>();
      for (const [, change] of VARIANTS)
        for (const [screen, texts] of await said(lang, change))
          for (const [text, who] of texts) if (who.length > 1) shared.add(`${screen}: «${text}» — ${who.join(', ')}`);
      expect([...shared]).toEqual([]);
    });
  }
  it('finds the headlines of every design: a new one names its classes above', async () => {
    const found = [...(await said('es', VARIANTS[0]![1])).values()].flatMap((texts) => [...texts.values()].flat());
    for (const d of DESIGNS)
      expect(found.filter((id) => id === d.id).length, d.id).toBeGreaterThanOrEqual(SCREENS.length - 2);
  });
});
