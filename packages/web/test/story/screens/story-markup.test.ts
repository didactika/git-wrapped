/** Every screen of every design closes what it opens, in the order it opened it, whatever the data. */
import { readFileSync } from 'node:fs';
import {
  DEFAULT_PACK,
  DEMO_PERSONA,
  buildBundle,
  createT,
  mergeRulePack,
  resolvePeriod,
  storySlides,
  syntheticEvents,
  type Dict,
  type WrappedBundle,
} from '@git-wrapped/core';
import { describe, expect, it } from 'vitest';
import { DESIGNS, loadDesign } from '../../../src/story/designs';
import { crossing } from '../../../src/story/designs/transit/art/service';
import { withTexts } from '../../../src/story/designs/use';
import { figures, type Ctx } from '../../../src/story/shared/ctx';
import { SCREENS, slideDef } from '../../../src/story/screens';

const dict = (l: string) =>
  JSON.parse(readFileSync(new URL(`../../../src/locales/${l}.json`, import.meta.url), 'utf8')) as Dict;
const dicts = { en: dict('en'), es: dict('es') };
const VOID = new Set(['area', 'br', 'col', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr']);

/** The first thing wrong with the nesting of `html`, or `null`. A `/>` closes an element only inside an SVG. */
function unbalanced(html: string): string | null {
  const open: string[] = [];
  const tag = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'<>])*)>|</g;
  for (const m of html.matchAll(tag)) {
    if (m[0].startsWith('<!--')) continue;
    const near = html.slice(Math.max(0, m.index - 60), m.index + 60);
    const [, closing, name, rest] = m;
    if (!name) return `a "<" that is no tag: ${near}`;
    if (closing) {
      const last = open.pop();
      if (last !== name) return `</${name}> closes <${last ?? 'nothing'}>: ${near}`;
      continue;
    }
    if (rest!.endsWith('/')) {
      if (name !== 'svg' && !open.includes('svg') && !VOID.has(name)) return `<${name}/> outside an SVG: ${near}`;
      continue;
    }
    if (!VOID.has(name)) open.push(name);
  }
  return open.length ? `never closed: <${open.join('> <')}>` : null;
}

const BADGES = [
  'palindrome',
  'sunday',
  'newyear',
  'zero-to-hundred',
  'novel',
  'no-wip',
  'tidy',
  'one-line',
  'green-guardian',
  'clean-pen',
  'lightning-review',
  'fire-streak',
  'thousand-nights',
  'twelve-months',
  'santa',
];
type Data = 'full' | 'scarce' | 'stress';

/** The demonstration person, with much of it missing or with far more of it than usual (as `scripts/e2e/layout/layout.ts` does). */
function bundle(data: Data): WrappedBundle {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, new Date('2026-12-28T10:00:00Z'));
  const events = syntheticEvents(3, DEMO_PERSONA, '2024-01-01', '2026-12-31');
  const b = buildBundle({
    person: { id: 'x', name: 'Ada', login: 'ada' },
    events,
    period,
    tz: 'UTC',
    me: [],
    pack: DEFAULT_PACK,
    now: new Date('2026-12-28T10:00:00Z'),
  });
  const s = b.stats as unknown as Record<string, any>;
  if (data === 'scarce') {
    for (const k of ['collab.network', 'code.repos', 'text.words', 'code.languages']) if (s[k]) s[k] = s[k].slice(0, 1);
    b.profile.badges = b.profile.badges.slice(0, 1);
    b.profile.locked = [];
    b.profile.modifier = null;
    s['volume.commits'] = 1;
    s['code.languagesEstimated'] = false;
    s['collab.avgFirstReviewHours'] = null;
    s['delivery.fixed'] = 0;
  }
  if (data === 'stress') {
    const badge = (i: number) => ({ id: BADGES[i % BADGES.length]!, icon: 'star', rarity: 0 });
    b.profile.badges = Array.from({ length: 20 }, (_, i) => badge(i)) as typeof b.profile.badges;
    b.profile.locked = Array.from({ length: 20 }, (_, i) => badge(i + 20)) as typeof b.profile.badges;
    s['volume.commits'] = 12888;
    s['volume.additions'] = 98765432;
    s['volume.deletions'] = 45678901;
    s['code.repos'] = (s['code.repos'] ?? []).map((r: object, i: number) => ({
      ...r,
      name: `platform-integration-service-${i}`,
      commits: 4888 - i * 700,
    }));
    s['collab.network'] = (s['collab.network'] ?? []).map((n: object, i: number) => ({
      ...n,
      login: `maximiliana-alexandra-${i}`,
      count: 900 - i,
    }));
  }
  return b;
}

it('the check of the nesting sees what is wrong', () => {
  expect(unbalanced('<div><svg viewBox="0 0 1 1"><path d="M0 0"/></svg><br><p title="a>b">x</p></div>')).toBeNull();
  expect(unbalanced('<div><p>x</div></p>')).toMatch(/<\/div> closes <p>/);
  expect(unbalanced('<div><p>x</p>')).toMatch(/never closed/);
  expect(unbalanced('<div></div></div>')).toMatch(/closes <nothing>/);
  expect(unbalanced('<span/>')).toMatch(/outside an SVG/);
  expect(unbalanced('<p>1 < 2</p>')).toMatch(/no tag/);
});

describe('the markup of every screen is balanced', () => {
  for (const meta of DESIGNS) {
    // One test for each kind of data: a design with much to draw takes seconds by itself.
    it.each(['full', 'scarce', 'stress'] as const)(
      `${meta.id} with %s data`,
      async (data) => {
        const design = await loadDesign(meta.id);
        const b = bundle(data);
        if (data === 'full') expect(b.slides).toEqual(expect.arrayContaining(SCREENS.map((s) => s.id)));
        for (const locale of ['en', 'es'] as const)
          for (const touch of [false, true]) {
            const t = withTexts(createT(dicts, locale, 'en'), design, locale);
            const x: Ctx = {
              b,
              s: b.stats,
              ...figures(locale, t),
              locale,
              name: b.person.name,
              touch,
              design: meta.id,
            };
            for (const id of b.slides) {
              const def = slideDef(id, design.screens)!;
              expect(unbalanced(def.html(x)), `${meta.id} ${id} ${data} ${locale}`).toBeNull();
            }
          }
      },
      120_000,
    );
  }
});

it('the line of the streak numbers a stop next to a sharp right-hand bend on the outside of it', () => {
  const b = bundle('full');
  b.stats['streak.longest'] = 26;
  const html = crossing({ b, s: b.stats, ...figures('en', createT(dicts, 'en', 'en')), locale: 'en', name: 'Ada' });
  const stop = /--nx:([^;]+);--ny:([^;]+);[^>]*><span>21<\/span>/.exec(html)!;
  expect(Number(stop[1])).toBeLessThan(0);
  expect(Number(stop[2])).toBeLessThan(0);
});

it('a text of a design takes its plural form as the shared ones do', () => {
  const t = withTexts(
    createT(dicts, 'en', 'en'),
    {
      texts: { en: { own_one: '{n} dot', own_other: '{n} dots', all_other: '{n} of them', flat: 'flat {n}' }, es: {} },
    } as never,
    'en',
  );
  expect([t('own', { n: 1 }), t('own', { n: 2 }), t('all', { n: 1 }), t('flat', { n: 2 })]).toEqual([
    '1 dot',
    '2 dots',
    '1 of them',
    'flat 2',
  ]);
  expect(t('u.commits', { n: 1 })).toBe('1 commit');
});

it('every plural text of a design wins over the shared one, in every form', async () => {
  let checked = 0;
  for (const meta of DESIGNS) {
    const design = await loadDesign(meta.id);
    for (const locale of ['en', 'es'] as const) {
      const own = design.texts[locale];
      const t = withTexts(createT(dicts, locale, 'en'), design, locale);
      for (const base of new Set(Object.keys(own).flatMap((k) => /^(.+)_(one|other)$/.exec(k)?.[1] ?? []))) {
        for (const n of [1, 2, 11]) {
          const raw = own[`${base}_${new Intl.PluralRules(locale).select(n)}`] ?? own[`${base}_other`]!;
          expect(t(base, { n }), `${meta.id} ${locale} ${base} ${n}`).toBe(raw.replaceAll('{n}', String(n)));
          checked++;
        }
      }
    }
  }
  expect(checked).toBeGreaterThan(0);
  const arcade = await loadDesign('arcade');
  expect(withTexts(createT(dicts, 'es', 'en'), arcade, 'es')('s.badges.l2', { n: 11 })).toBe('desbloqueados: 11');
});

describe('a rules file that leaves nobody with an archetype', () => {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, new Date('2026-12-28T10:00:00Z'));
  const events = syntheticEvents(3, DEMO_PERSONA, '2024-01-01', '2026-12-31');
  const pack = mergeRulePack(DEFAULT_PACK, { replace_defaults: true, archetypes: [], badges: DEFAULT_PACK.badges });
  const b = buildBundle({
    person: { id: 'x', name: 'Ada', login: 'ada' },
    events,
    period,
    tz: 'UTC',
    me: [],
    pack,
    now: new Date('2026-12-28T10:00:00Z'),
  });

  it('has no screen of the archetype, also in a Wrapped that was published listing it', () => {
    expect(b.profile.archetype).toBeNull();
    expect(b.slides).not.toContain('archetype');
    expect(b.slides).toContain('badges');
    expect(storySlides(['open', 'archetype', 'share'], b.profile)).toEqual(['open', 'share']);
    expect(storySlides(['open', 'archetype', 'share'], bundle('full').profile)).toContain('archetype');
  });

  it.each(DESIGNS.map((m) => m.id))('%s draws every other screen and names no archetype', async (id) => {
    const design = await loadDesign(id);
    for (const locale of ['en', 'es'] as const) {
      const t = withTexts(createT(dicts, locale, 'en'), design, locale);
      const x: Ctx = { b, s: b.stats, ...figures(locale, t), locale, name: b.person.name, design: id };
      for (const screen of b.slides) {
        const html = slideDef(screen, design.screens)!.html(x);
        expect(unbalanced(html), `${id} ${screen} ${locale}`).toBeNull();
        if (screen === 'share')
          for (const key of ['s.share.arch', 'cos.share.arch']) expect(html).not.toContain(`>${t(key)}<`);
      }
    }
  });
});
