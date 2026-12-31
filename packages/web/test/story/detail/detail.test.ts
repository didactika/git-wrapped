import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEMO_PERSONA,
  DEFAULT_PACK,
  buildBundle,
  createT,
  resolvePeriod,
  syntheticEvents,
  type Dict,
  type Stats,
  type WrappedBundle,
} from '@git-wrapped/core';
import { NavStack, keyOf, parseKey, targets, type DetailView } from '../../../src/story/detail/model';
import { condProgress, rankOf, traitValues, viewFor } from '../../../src/story/detail/views';
import { slideDef as screenDef, SCREENS } from '../../../src/story/screens';
import classic from '../../../src/story/designs/classic/screens';
import type { Ctx } from '../../../src/story/shared/ctx';
import coffee from '../../../../module-api/test/fixtures/coffee';
import { addModuleTexts, registerModules } from '../../../src/app/modules';

const slideDef = (id: string) => screenDef(id, classic);
const SLIDE_DEFS = SCREENS.map((d) => screenDef(d.id, classic)!);

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'src', 'locales');
const dicts: Record<string, Dict> = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')))
  dicts[f.replace('.json', '')] = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Dict;

registerModules([coffee]);
addModuleTexts(dicts);
const extraSlides = coffee.slides!.map((s) => ({
  id: s.id,
  act: s.act,
  after: s.after,
  when: s.when,
  module: coffee.id,
}));
const defs = (b: WrappedBundle) => b.slides.map((id) => slideDef(id)!);

const today = new Date('2026-12-20T12:00:00Z');
function ctxFor(b: WrappedBundle, locale = 'en'): Ctx {
  const nf = new Intl.NumberFormat(locale);
  const df = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return {
    b,
    s: b.stats,
    t: createT(dicts, locale, 'en'),
    n: (v) => nf.format(v),
    d: (v) => df.format(v),
    locale,
    name: b.person.name,
  };
}
const bundle = (seed: number, module: boolean): WrappedBundle => {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, today);
  const ev = syntheticEvents(seed, DEMO_PERSONA, '2026-01-01', '2026-12-31');
  if (module) ev.ext = { coffee: (coffee.data!.demo as () => unknown)() };
  return buildBundle({
    person: { id: 'demo', name: 'Demo', login: 'demo-user' },
    events: ev,
    period,
    extraSlides,
    now: today,
  });
};
const full = bundle(3, true);
const solo = bundle(2, false);

/** All the `data-d` keys a screen offers. */
const keysIn = (html: string): string[] =>
  [...html.matchAll(/data-d="([^"]*)"/g)].map((m) =>
    (m[1] as string)
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&'),
  );
/** Walks the views reachable from a key (breadth first), with a limit. */
function reach(
  x: Ctx,
  start: string[],
  seen = new Map<string, DetailView>(),
): { seen: Map<string, DetailView>; dead: string[] } {
  const dead: string[] = [];
  const queue = [...start];
  while (queue.length) {
    const k = queue.shift() as string;
    if (seen.has(k)) continue;
    const v = viewFor(x, k);
    if (!v) {
      dead.push(k);
      continue;
    }
    seen.set(k, v);
    queue.push(...targets(v));
  }
  return { seen, dead };
}
const strings = (v: DetailView): string[] =>
  JSON.stringify(v)
    .match(/"(?:[^"\\]|\\.)*"/g)
    ?.map((s) => JSON.parse(s) as string) ?? [];

describe('navigation stack', () => {
  it('stacks, goes back and remembers the scroll', () => {
    const n = new NavStack('day:2026-03-04');
    expect(n.depth).toBe(1);
    expect(n.canBack).toBe(false);
    expect(n.back()).toBeUndefined();
    n.remember(120);
    expect(n.go('month:2026-03')).toBe('push');
    expect(n.depth).toBe(2);
    expect(n.below?.key).toBe('day:2026-03-04');
    expect(n.go('month:2026-03')).toBe('none');
    expect(n.depth).toBe(2);
    const prev = n.back();
    expect(prev).toMatchObject({ key: 'day:2026-03-04', scroll: 120 });
    expect(n.depth).toBe(1);
  });
  it('going back to a view already in the stack does not duplicate it', () => {
    const n = new NavStack('a');
    n.go('b');
    n.go('c');
    expect(n.go('a')).toBe('pop');
    expect(n.keys).toEqual(['a']);
    n.go('b');
    n.go('c');
    expect(n.go('b')).toBe('pop');
    expect(n.keys).toEqual(['a', 'b']);
  });
  it('does not grow without limit and keeps the first view', () => {
    const n = new NavStack('root', 4);
    for (let i = 0; i < 20; i++) n.go(`v${i}`);
    expect(n.depth).toBe(4);
    expect(n.keys[0]).toBe('root');
    expect(n.top?.key).toBe('v19');
  });
  it('lee y escribe claves', () => {
    expect(keyOf('day', '2026-03-04')).toBe('day:2026-03-04');
    expect(keyOf('streak')).toBe('streak');
    expect(parseKey('lang:C++')).toEqual({ kind: 'lang', arg: 'C++' });
    expect(parseKey('lang:a:b')).toEqual({ kind: 'lang', arg: 'a:b' });
    expect(parseKey('impact')).toEqual({ kind: 'impact', arg: '' });
  });
});

describe('detail views from the data bundle', () => {
  const x = ctxFor(full);
  it('each screen offers only details that exist and each row leads to a real view', () => {
    for (const b of [full, solo]) {
      const c = ctxFor(b);
      const shared = new Map<string, DetailView>();
      for (const id of b.slides) {
        const def = slideDef(id)!;
        const html = def.html(c);
        expect(html, `${id} sin data-tip`).not.toContain('data-tip');
        const keys = keysIn(html);
        const { dead } = reach(c, keys, shared);
        expect(dead, `${id}: claves sin vista`).toEqual([]);
      }
    }
  });
  it('every interactive screen explains how and has its hint translated', () => {
    for (const lang of Object.keys(dicts))
      for (const d of SLIDE_DEFS.filter((s) => s.interactive))
        expect(dicts[lang]?.[`s.${d.id}.hint`], `${lang} s.${d.id}.hint`).toBeTruthy();
  });
  it('the screens with a detail offer it and the others invent nothing', () => {
    const offered = (b: WrappedBundle, id: string) => keysIn(slideDef(id)!.html(ctxFor(b)));
    for (const id of [
      'commits',
      'calendar',
      'clock',
      'languages',
      'repos',
      'words',
      'badges',
      'archetype',
      'streak',
      'lines',
    ])
      expect(offered(full, id).length, id).toBeGreaterThan(0);
    for (const id of ['open', 'share', 'chrono', 'mugs']) expect(offered(full, id), id).toEqual([]);
    for (const id of ['coffee']) expect(offered(full, id).length, id).toBeGreaterThan(0);
  });
  it('the views leave no translation key unresolved in any language', () => {
    for (const lang of Object.keys(dicts)) {
      const c = ctxFor(full, lang);
      const starts = defs(full).flatMap((d) => keysIn(d.html(c)));
      const { seen } = reach(c, starts);
      expect(seen.size).toBeGreaterThan(20);
      for (const v of seen.values())
        for (const s of strings(v))
          expect(s, `${lang} ${v.key}`).not.toMatch(/^(d|s|u|rarity|trait|badge|slide)\.[A-Za-z]/);
    }
  });
  it('day: real figures of the calendar and no view for an empty day', () => {
    const best = full.stats['calendar.busiest'] as NonNullable<Stats['calendar.busiest']>;
    const v = viewFor(x, `day:${best.date}`) as DetailView;
    expect(v).not.toBeNull();
    const m = v.blocks.find((b) => b.kind === 'metrics');
    // the commits of that day are already on the screen: the main figure is how many times an average day
    expect(m && m.kind === 'metrics' ? m.items.map((i) => i.value) : []).not.toContain(best.commits);
    expect(m && m.kind === 'metrics' ? m.items[0]?.prefix : '').toBe('×');
    expect(JSON.stringify(v)).toContain('Your busiest day');
    const other = Object.entries(full.stats['calendar.days']).find(([d, c]) => d !== best.date && c > 0) as [
      string,
      number,
    ];
    const om = (viewFor(x, `day:${other[0]}`) as DetailView).blocks.find((b) => b.kind === 'metrics');
    expect(om && om.kind === 'metrics' ? om.items[0]?.value : -1).toBe(other[1]);
    const empty =
      Object.keys(full.stats['calendar.days']).find((d) => full.stats['calendar.days'][d] === 0) ?? '2026-01-01T';
    expect(viewFor(x, `day:${empty}`)).toBeNull();
    expect(viewFor(x, 'day:not-a-date')).toBeNull();
  });
  it('month: sum of its days and navigation to a day (without jumping from month to month)', () => {
    const mo = full.stats['volume.monthly'].find((m) => m.commits > 0) as { month: string; commits: number };
    const v = viewFor(x, `month:${mo.month}`) as DetailView;
    const series = v.blocks.find((b) => b.kind === 'series');
    expect(series && series.kind === 'series' ? series.points.reduce((t, p) => t + p.value, 0) : -1).toBe(mo.commits);
    const t = targets(v);
    expect(t.some((k) => k.startsWith('day:'))).toBe(true);
    expect(t.some((k) => k.startsWith('month:'))).toBe(false);
  });
  it('language, repository and partner: order and percentage consistent with the data', () => {
    const l0 = full.stats['code.languages'][0] as { name: string; pct: number; lines: number };
    const lv = viewFor(x, `lang:${l0.name}`) as DetailView;
    const lm = lv.blocks[0];
    expect(lm?.kind === 'metrics' ? lm.items.map((i) => i.value) : []).toEqual([l0.lines, 1]);
    const r0 = full.stats['code.repos'][0] as { name: string; commits: number };
    const rv = viewFor(x, `repo:${r0.name}`) as DetailView;
    expect(rv.title).toBe(r0.name);
    expect(rv.subtitle).toBeUndefined();
    const p0 = (full.stats['collab.network'] ?? [])[0] as { login: string; count: number };
    const pv = viewFor(x, `person:${p0.login}`) as DetailView;
    expect(pv.title).toBe(p0.login);
    expect(viewFor(x, 'person:nadie')).toBeNull();
    expect(viewFor(x, 'repo:nada')).toBeNull();
    expect(viewFor(x, 'lang:nada')).toBeNull();
  });
  it('hour: exists only if there are commits in that hour', () => {
    const hours = full.stats['rhythm.hours'];
    const peak = full.stats['rhythm.peakHour'];
    expect(viewFor(x, `hour:${peak}`)).not.toBeNull();
    const none = hours.findIndex((v) => v === 0);
    if (none >= 0) expect(viewFor(x, `hour:${none}`)).toBeNull();
    expect(viewFor(x, 'hour:24')).toBeNull();
    expect(viewFor(x, 'hour:x')).toBeNull();
  });
  it('badge: real progress towards the rule and others within reach', () => {
    const earned = full.profile.badges[0] as { id: string };
    const v = viewFor(x, `badge:${earned.id}`) as DetailView;
    expect(v.title).not.toBe(earned.id);
    const unearned = DEFAULT_PACK.badges.find(
      (b) => !b.secret && !full.profile.badges.some((e) => e.id === b.id) && !!b.when && 'metric' in b.when,
    );
    if (unearned) {
      const lv = viewFor(x, `badge:${unearned.id}`) as DetailView;
      const prog = lv.blocks.find((b) => b.kind === 'progress');
      expect(prog && prog.kind === 'progress' ? prog.ratio : -1).toBeLessThan(1);
    }
    expect(viewFor(x, 'badge:no-existe')).toBeNull();
  });
  it('badge: a condition published with signs is still shown, and the numbers of a row are words', () => {
    const b = structuredClone(full);
    const condition = { es: 'Racha más larga (días) ≥ 999', en: 'Longest streak (days) ≥ 999' };
    b.profile.locked = [
      {
        id: 'old-one',
        icon: 'star',
        rarity: 1,
        condition,
        progress: [{ id: 'streak', value: 3, target: 999, op: 'gte', met: false }],
      },
    ];
    b.profile.custom = { 'old-one': { name: { en: 'Old one' } } };
    const v = viewFor(ctxFor(b), 'badge:old-one') as DetailView;
    expect(strings(v)).toContain('at least 999');
    delete b.profile.locked[0]!.progress;
    expect(strings(viewFor(ctxFor(b), 'badge:old-one') as DetailView)).toContain(condition.en);
  });
  it('badge: the near ones come from the profile, without computing them again', () => {
    const b = structuredClone(full);
    const ids = DEFAULT_PACK.badges
      .filter((r) => !r.secret && !b.profile.badges.some((e) => e.id === r.id))
      .map((r) => r.id)
      .slice(0, 3);
    expect(ids.length).toBe(3);
    b.profile.near = ids;
    b.profile.nearProgress = { [ids[0] as string]: 0.91, [ids[1] as string]: 0.72, [ids[2] as string]: 0.61 };
    const v = viewFor(ctxFor(b), `badge:${ids[0]}`) as DetailView;
    const rk = v.blocks.find((k) => k.kind === 'ranking');
    expect(rk && rk.kind === 'ranking' ? rk.rows.map((r) => r.value) : []).toEqual(['72 %', '61 %']);
    b.profile.near = [];
    b.profile.nearProgress = {};
    expect((viewFor(ctxFor(b), `badge:${ids[0]}`) as DetailView).blocks.some((k) => k.kind === 'ranking')).toBe(false);
  });
  it('asking for a missing datum opens nothing', () => {
    const none = bundle(2, false);
    const c = ctxFor(none);
    expect(viewFor(c, 'cups')).toBeNull();
    expect(viewFor(c, 'cup:Corner')).toBeNull();
    expect(viewFor(c, 'desconocida:1')).toBeNull();
  });
});

describe('progress towards a condition', () => {
  const s = full.stats;
  it('ratio for minimums and maximums, and the minimum in "all"', () => {
    const half = { ...s, 'volume.commits': 500 } as Stats;
    expect(condProgress({ metric: 'commits', gte: 1000 }, half).ratio).toBeCloseTo(0.5, 5);
    expect(condProgress({ metric: 'commits', gte: 100 }, half)).toMatchObject({ ratio: 1, parts: [{ met: true }] });
    const slow = { ...s, 'collab.avgFirstReviewHours': 8 } as Stats;
    expect(condProgress({ metric: 'firstReviewHours', lt: 4 }, slow).ratio).toBeCloseTo(0.5, 5);
    const all = condProgress(
      {
        all: [
          { metric: 'commits', gte: 1000 },
          { metric: 'commits', gte: 2000 },
        ],
      },
      half,
    );
    expect(all.ratio).toBeCloseTo(0.25, 5);
    expect(all.parts.length).toBe(2);
    expect(
      condProgress(
        {
          any: [
            { metric: 'commits', gte: 1000 },
            { metric: 'commits', gte: 600 },
          ],
        },
        half,
      ).ratio,
    ).toBeCloseTo(500 / 600, 5);
  });
  it('what depends on a date has no meter and a missing datum counts as zero', () => {
    expect(condProgress({ trivia: 'christmas' }, s)).toMatchObject({ known: false, parts: [] });
    const noReview = { ...s, 'collab.avgFirstReviewHours': null } as Stats;
    expect(condProgress({ metric: 'firstReviewHours', lt: 4 }, noReview)).toMatchObject({ ratio: 0, known: false });
  });
  it('position in a list', () => {
    expect(rankOf(5, [9, 5, 3, 5])).toBe(2);
    expect(rankOf(9, [9, 5])).toBe(1);
  });
});

describe('the detail does not repeat what the screen already says', () => {
  const x = ctxFor(full);
  const startsOf = (c: Ctx, b: WrappedBundle) => defs(b).flatMap((d) => keysIn(d.html(c)));
  /** The figures a view shows large: the subtitle, the metrics and the ring. */
  const figures = (v: DetailView): string[] => {
    const f: string[] = [];
    if (v.subtitle) f.push(v.subtitle);
    for (const b of v.blocks) {
      if (b.kind === 'metrics') b.items.forEach((m) => f.push(`${m.prefix ?? ''}${m.value}${m.suffix ?? ''}`));
      if (b.kind === 'ring') f.push(b.value);
    }
    return f.filter((s) => /\d/.test(s));
  };
  it('in no view does a figure appear twice between header, metrics and ring', () => {
    for (const b of [full, solo]) {
      const c = ctxFor(b);
      const { seen } = reach(c, startsOf(c, b));
      for (const v of seen.values()) {
        const f = figures(v);
        expect(new Set(f).size, `${v.key}: ${f.join(' | ')}`).toBe(f.length);
        expect(v.subtitle, v.key).not.toBe(v.title);
      }
    }
  });
  const vals = (v: DetailView, kind: 'metrics'): number[] =>
    v.blocks.flatMap((b) => (b.kind === kind ? b.items.map((m) => m.value) : []));
  it('lines: repeats neither what was added nor what was deleted', () => {
    const v = viewFor(x, 'lines') as DetailView;
    const s = full.stats;
    expect(vals(v, 'metrics')).not.toContain(s['volume.additions']);
    expect(vals(v, 'metrics')).not.toContain(s['volume.deletions']);
    expect(v.title).not.toBe(x.t('s.lines.say'));
  });
  it('biggest commit: how many times its average and its share of the period, without what the terminal says', () => {
    const v = viewFor(x, 'commit:biggest') as DetailView;
    const g = full.stats['code.biggest'] as NonNullable<Stats['code.biggest']>;
    expect(vals(v, 'metrics')).not.toContain(g.additions);
    expect(vals(v, 'metrics')).not.toContain(g.files);
    expect(vals(v, 'metrics')).not.toContain(g.deletions);
    expect(vals(v, 'metrics').length).toBeGreaterThan(0);
  });
  it('language, word, trait, streak and repositories do not repeat the figure of their screen', () => {
    const s = full.stats;
    const l0 = s['code.languages'][0] as { name: string; pct: number };
    const ring = (v: DetailView): string[] => v.blocks.flatMap((b) => (b.kind === 'ring' ? [b.value] : []));
    const rows = (v: DetailView): string[] =>
      v.blocks.flatMap((b) => (b.kind === 'ranking' ? b.rows.map((r) => r.value ?? '') : []));
    expect(ring(viewFor(x, `lang:${l0.name}`) as DetailView)).not.toContain(`${x.d(l0.pct)} %`);
    const word = s['text.words'][0] as { word: string; count: number };
    expect(vals(viewFor(x, `word:${word.word}`) as DetailView, 'metrics')).not.toContain(word.count);
    for (const [id, score] of traitValues(s)) {
      const v = viewFor(x, `trait:${id}`) as DetailView;
      expect(vals(v, 'metrics'), id).not.toContain(score);
      expect(rows(v), id).toEqual([]);
    }
    expect((viewFor(x, 'streak') as DetailView).title).not.toMatch(/\d/);
    const repo = s['code.repos'][0] as { name: string; commits: number };
    for (const key of [`repo:${repo.name}`, 'commits'])
      expect(rows(viewFor(x, key) as DetailView), key).not.toContain(x.n(repo.commits));
  });
  it('reviews: repeats neither given nor received and counts pull requests and issues', () => {
    const v = viewFor(x, 'reviews') as DetailView;
    const s = full.stats;
    expect(vals(v, 'metrics')).not.toContain(s['collab.reviewsGiven'] as number);
    expect(vals(v, 'metrics')).not.toContain(s['collab.reviewsReceived'] as number);
    expect(JSON.stringify(v)).toContain('Pull requests opened');
  });
  it('the view of a module leads to its own and no key is left untranslated', () => {
    for (const lang of Object.keys(dicts)) {
      const { seen, dead } = reach(ctxFor(full, lang), ['cups']);
      expect(dead).toEqual([]);
      expect(seen.size).toBe(3);
      for (const v of seen.values())
        for (const t of strings(v)) expect(t, `${lang} ${v.key}`).not.toMatch(/^(d|s|badge)\.[A-Za-z]/);
    }
    expect(viewFor(x, 'badge:barista')?.title).toBe('Barista');
  });
});

describe('continuous delivery: the detail comes from the real data of the bundle', () => {
  const x = ctxFor(full);
  const s = full.stats;
  it('month by month, repositories that fail most and time to get back to green', () => {
    const v = viewFor(x, 'pipes') as DetailView;
    expect(v).not.toBeNull();
    const monthly = s['delivery.monthly'] as NonNullable<Stats['delivery.monthly']>;
    const ser = v.blocks.find((b) => b.kind === 'series');
    expect(ser && ser.kind === 'series' ? ser.points.reduce((t, p) => t + p.value, 0) : -1).toBe(
      s['delivery.pipelines'],
    );
    expect(ser && ser.kind === 'series' ? ser.points.reduce((t, p) => t + (p.fail ?? 0), 0) : -1).toBe(
      monthly.reduce((t, m) => t + m.failed, 0),
    );
    const repos = s['delivery.repos'] ?? [];
    const rk = v.blocks.find((b) => b.kind === 'ranking');
    if (repos.length)
      expect(rk && rk.kind === 'ranking' ? rk.rows.map((r) => r.label) : []).toEqual(repos.map((r) => r.name));
  });
  it('repeats neither the green percentage nor the total of the screen', () => {
    const v = viewFor(x, 'pipes') as DetailView;
    const text = JSON.stringify({ ...v, blocks: v.blocks.filter((b) => b.kind !== 'series') });
    expect(text).not.toContain(`${x.d(s['delivery.successPct'] as number)} %`);
    expect(vals2(v)).not.toContain(s['delivery.pipelines'] as number);
    expect(v.title).not.toContain('%');
  });
  it('without the delivery detail (earlier bundles) it is not offered', () => {
    const old = structuredClone(full);
    delete old.stats['delivery.monthly'];
    delete old.stats['delivery.repos'];
    delete old.stats['delivery.recovery'];
    expect(viewFor(ctxFor(old), 'pipes')).toBeNull();
    const html = (SLIDE_DEFS.find((d) => d.id === 'pipes') as (typeof SLIDE_DEFS)[number]).html(ctxFor(old));
    expect(html).not.toContain('data-d="pipes"');
  });
  function vals2(v: DetailView): number[] {
    return v.blocks.flatMap((b) => (b.kind === 'metrics' ? b.items.map((m) => m.value) : []));
  }
});

describe('no cycles between elements of the same kind', () => {
  const x = ctxFor(full);
  /** Kind of a key: `day:…` → day. */
  const kind = (k: string) => parseKey(k).kind;
  it('no view links to another of its own kind', () => {
    const c = ctxFor(full);
    const starts = defs(full).flatMap((d) => keysIn(d.html(c)));
    const { seen } = reach(c, starts);
    for (const v of seen.values()) for (const k of targets(v)) expect(kind(k), `${v.key} → ${k}`).not.toBe(kind(v.key));
  });
  it('language: repositories where it was written, each opens its detail, and no jumps between languages', () => {
    const l0 = full.stats['code.languages'][0] as { name: string };
    const v = viewFor(x, `lang:${l0.name}`) as DetailView;
    const det = (full.stats['code.langDetail'] as NonNullable<Stats['code.langDetail']>)[l0.name] as NonNullable<
      Stats['code.langDetail']
    >[string];
    const rk = v.blocks.find((b) => b.kind === 'ranking');
    expect(rk && rk.kind === 'ranking' ? rk.rows.map((r) => r.label) : []).toEqual(det.repos.map((r) => r.name));
    expect(targets(v).every((k) => k.startsWith('repo:'))).toBe(true);
    expect(targets(v).length).toBeGreaterThan(0);
  });
  it('language without a split by repository (earlier bundles): breakdown without links', () => {
    const old = structuredClone(full);
    delete old.stats['code.langDetail'];
    const l0 = old.stats['code.languages'][0] as { name: string };
    expect(targets(viewFor(ctxFor(old), `lang:${l0.name}`) as DetailView)).toEqual([]);
  });
});
