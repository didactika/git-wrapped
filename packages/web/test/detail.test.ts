import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEMO_PERSONA, DEFAULT_PACK, buildBundle, createT, resolvePeriod, syntheticEvents, type Dict, type Stats, type WrappedBundle } from '@git-wrapped/core';
import { NavStack, keyOf, parseKey, targets, type DetailView } from '../src/story/model';
import { condProgress, rankOf, traitValues, viewFor } from '../src/story/views';
import { SLIDE_DEFS } from '../src/story/slides';
import type { Ctx } from '../src/story/ctx';

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'src', 'locales');
const dicts: Record<string, Dict> = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) dicts[f.replace('.json', '')] = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Dict;

const today = new Date('2026-12-20T12:00:00Z');
function ctxFor(b: WrappedBundle, locale = 'en'): Ctx {
  const nf = new Intl.NumberFormat(locale); const df = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return { b, s: b.stats, t: createT(dicts, locale, 'en'), n: (v) => nf.format(v), d: (v) => df.format(v), locale, name: b.person.name };
}
const bundle = (seed: number, team: boolean): WrappedBundle => {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, today);
  const ev = syntheticEvents(seed, DEMO_PERSONA, '2026-01-01', '2026-12-31', team);
  return buildBundle({ person: { id: 'demo', name: 'Demo', login: 'demo-user' }, events: ev, period, team, now: today });
};
const team = bundle(3, true);
const solo = bundle(2, false);

/** Todas las claves `data-d` que una pantalla ofrece. */
const keysIn = (html: string): string[] => [...html.matchAll(/data-d="([^"]*)"/g)].map((m) => (m[1] as string).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
/** Recorre las vistas alcanzables desde una clave (anchura), con un tope. */
function reach(x: Ctx, start: string[], seen = new Map<string, DetailView>()): { seen: Map<string, DetailView>; dead: string[] } {
  const dead: string[] = []; const queue = [...start];
  while (queue.length) {
    const k = queue.shift() as string; if (seen.has(k)) continue;
    const v = viewFor(x, k);
    if (!v) { dead.push(k); continue; }
    seen.set(k, v); queue.push(...targets(v));
  }
  return { seen, dead };
}
const strings = (v: DetailView): string[] => JSON.stringify(v).match(/"(?:[^"\\]|\\.)*"/g)?.map((s) => JSON.parse(s) as string) ?? [];

describe('pila de navegación', () => {
  it('apila, vuelve y recuerda el desplazamiento', () => {
    const n = new NavStack('day:2026-03-04');
    expect(n.depth).toBe(1); expect(n.canBack).toBe(false); expect(n.back()).toBeUndefined();
    n.remember(120);
    expect(n.go('month:2026-03')).toBe('push'); expect(n.depth).toBe(2); expect(n.below?.key).toBe('day:2026-03-04');
    expect(n.go('month:2026-03')).toBe('none'); expect(n.depth).toBe(2);
    const prev = n.back();
    expect(prev).toMatchObject({ key: 'day:2026-03-04', scroll: 120 }); expect(n.depth).toBe(1);
  });
  it('volver a una vista que ya está en la pila no la duplica', () => {
    const n = new NavStack('a');
    n.go('b'); n.go('c');
    expect(n.go('a')).toBe('pop'); expect(n.keys).toEqual(['a']);
    n.go('b'); n.go('c'); expect(n.go('b')).toBe('pop'); expect(n.keys).toEqual(['a', 'b']);
  });
  it('no crece sin límite y conserva la primera vista', () => {
    const n = new NavStack('root', 4);
    for (let i = 0; i < 20; i++) n.go(`v${i}`);
    expect(n.depth).toBe(4); expect(n.keys[0]).toBe('root'); expect(n.top?.key).toBe('v19');
  });
  it('lee y escribe claves', () => {
    expect(keyOf('day', '2026-03-04')).toBe('day:2026-03-04'); expect(keyOf('streak')).toBe('streak');
    expect(parseKey('lang:C++')).toEqual({ kind: 'lang', arg: 'C++' }); expect(parseKey('lang:a:b')).toEqual({ kind: 'lang', arg: 'a:b' }); expect(parseKey('impact')).toEqual({ kind: 'impact', arg: '' });
  });
});

describe('vistas de detalle desde el paquete de datos', () => {
  const x = ctxFor(team);
  it('cada pantalla ofrece solo detalles que existen y cada fila lleva a una vista real', () => {
    for (const b of [team, solo]) {
      const c = ctxFor(b); const shared = new Map<string, DetailView>();
      for (const id of b.slides) {
        const def = SLIDE_DEFS.find((d) => d.id === id) as (typeof SLIDE_DEFS)[number];
        const html = def.html(c);
        expect(html, `${id} sin data-tip`).not.toContain('data-tip');
        const keys = keysIn(html);
        const { dead } = reach(c, keys, shared);
        expect(dead, `${id}: claves sin vista`).toEqual([]);
      }
    }
  });
  it('toda pantalla interactiva explica cómo y tiene su pista traducida', () => {
    for (const lang of Object.keys(dicts)) for (const d of SLIDE_DEFS.filter((s) => s.interactive)) expect(dicts[lang]?.[`s.${d.id}.hint`], `${lang} s.${d.id}.hint`).toBeTruthy();
  });
  it('las pantallas con detalle lo ofrecen y las demás no inventan nada', () => {
    const offered = (b: WrappedBundle, id: string) => keysIn((SLIDE_DEFS.find((d) => d.id === id) as (typeof SLIDE_DEFS)[number]).html(ctxFor(b)));
    for (const id of ['commits', 'calendar', 'clock', 'languages', 'repos', 'words', 'badges', 'archetype', 'streak', 'lines']) expect(offered(team, id).length, id).toBeGreaterThan(0);
    for (const id of ['open', 'share', 'chrono', 'pulse']) expect(offered(team, id), id).toEqual([]);
    for (const id of ['globe', 'people', 'plugin']) expect(offered(team, id).length, id).toBeGreaterThan(0);
  });
  it('las vistas no dejan claves de traducción sin resolver en ningún idioma', () => {
    for (const lang of Object.keys(dicts)) {
      const c = ctxFor(team, lang);
      const starts = SLIDE_DEFS.filter((d) => team.slides.includes(d.id)).flatMap((d) => keysIn(d.html(c)));
      const { seen } = reach(c, starts);
      expect(seen.size).toBeGreaterThan(20);
      for (const v of seen.values()) for (const s of strings(v)) expect(s, `${lang} ${v.key}`).not.toMatch(/^(d|s|u|rarity|trait|badge|slide)\.[A-Za-z]/);
    }
  });
  it('día: cifras reales del calendario y sin vista para un día vacío', () => {
    const best = team.stats['calendar.busiest'] as NonNullable<Stats['calendar.busiest']>;
    const v = viewFor(x, `day:${best.date}`) as DetailView;
    expect(v).not.toBeNull();
    const m = v.blocks.find((b) => b.kind === 'metrics');
    // los commits de ese día ya están en la pantalla: la cifra principal es cuántas veces un día medio
    expect(m && m.kind === 'metrics' ? m.items.map((i) => i.value) : []).not.toContain(best.commits);
    expect(m && m.kind === 'metrics' ? m.items[0]?.prefix : '').toBe('×');
    expect(JSON.stringify(v)).toContain('Your busiest day');
    const other = Object.entries(team.stats['calendar.days']).find(([d, c]) => d !== best.date && c > 0) as [string, number];
    const om = (viewFor(x, `day:${other[0]}`) as DetailView).blocks.find((b) => b.kind === 'metrics');
    expect(om && om.kind === 'metrics' ? om.items[0]?.value : -1).toBe(other[1]);
    const empty = Object.keys(team.stats['calendar.days']).find((d) => team.stats['calendar.days'][d] === 0) ?? '2026-01-01T';
    expect(viewFor(x, `day:${empty}`)).toBeNull();
    expect(viewFor(x, 'day:no-es-fecha')).toBeNull();
  });
  it('mes: suma de sus días y navegación a un día (sin saltar de mes en mes)', () => {
    const mo = team.stats['volume.monthly'].find((m) => m.commits > 0) as { month: string; commits: number };
    const v = viewFor(x, `month:${mo.month}`) as DetailView;
    const series = v.blocks.find((b) => b.kind === 'series');
    expect(series && series.kind === 'series' ? series.points.reduce((t, p) => t + p.value, 0) : -1).toBe(mo.commits);
    const t = targets(v);
    expect(t.some((k) => k.startsWith('day:'))).toBe(true); expect(t.some((k) => k.startsWith('month:'))).toBe(false);
  });
  it('lenguaje, repositorio y compañero: orden y porcentaje coherentes con los datos', () => {
    const l0 = team.stats['code.languages'][0] as { name: string; pct: number; lines: number };
    const lv = viewFor(x, `lang:${l0.name}`) as DetailView;
    const lm = lv.blocks[0];
    expect(lm?.kind === 'metrics' ? lm.items.map((i) => i.value) : []).toEqual([l0.lines, 1]);
    const r0 = team.stats['code.repos'][0] as { name: string; commits: number };
    const rv = viewFor(x, `repo:${r0.name}`) as DetailView;
    expect(rv.title).toBe(r0.name); expect(rv.subtitle).toBeUndefined();
    const p0 = (team.stats['collab.network'] ?? [])[0] as { login: string; count: number };
    const pv = viewFor(x, `person:${p0.login}`) as DetailView;
    expect(pv.title).toBe(p0.login);
    expect(viewFor(x, 'person:nadie')).toBeNull(); expect(viewFor(x, 'repo:nada')).toBeNull(); expect(viewFor(x, 'lang:nada')).toBeNull();
  });
  it('hora: solo existe si hay commits en esa hora', () => {
    const hours = team.stats['rhythm.hours'];
    const peak = team.stats['rhythm.peakHour'];
    expect(viewFor(x, `hour:${peak}`)).not.toBeNull();
    const none = hours.findIndex((v) => v === 0);
    if (none >= 0) expect(viewFor(x, `hour:${none}`)).toBeNull();
    expect(viewFor(x, 'hour:24')).toBeNull(); expect(viewFor(x, 'hour:x')).toBeNull();
  });
  it('insignia: avance real hacia la regla y otras al alcance', () => {
    const earned = team.profile.badges[0] as { id: string };
    const v = viewFor(x, `badge:${earned.id}`) as DetailView;
    expect(v.title).not.toBe(earned.id);
    const unearned = DEFAULT_PACK.badges.find((b) => !b.secret && !b.team && !team.profile.badges.some((e) => e.id === b.id) && 'metric' in b.when);
    if (unearned) {
      const lv = viewFor(x, `badge:${unearned.id}`) as DetailView;
      const prog = lv.blocks.find((b) => b.kind === 'progress');
      expect(prog && prog.kind === 'progress' ? prog.ratio : -1).toBeLessThan(1);
    }
    expect(viewFor(x, 'badge:no-existe')).toBeNull();
  });
  it('insignia: las cercanas salen del perfil, sin recalcularlas', () => {
    const b = structuredClone(team);
    const ids = DEFAULT_PACK.badges.filter((r) => !r.secret && !b.profile.badges.some((e) => e.id === r.id)).map((r) => r.id).slice(0, 3);
    expect(ids.length).toBe(3);
    b.profile.near = ids; b.profile.nearProgress = { [ids[0] as string]: 0.91, [ids[1] as string]: 0.72, [ids[2] as string]: 0.61 };
    const v = viewFor(ctxFor(b), `badge:${ids[0]}`) as DetailView;
    const rk = v.blocks.find((k) => k.kind === 'ranking');
    expect(rk && rk.kind === 'ranking' ? rk.rows.map((r) => r.value) : []).toEqual(['72 %', '61 %']);
    b.profile.near = []; b.profile.nearProgress = {};
    expect((viewFor(ctxFor(b), `badge:${ids[0]}`) as DetailView).blocks.some((k) => k.kind === 'ranking')).toBe(false);
  });
  it('la solicitud de un dato que falta no abre nada', () => {
    const none = bundle(2, false);
    const c = ctxFor(none);
    expect(viewFor(c, 'impact')).toBeNull(); expect(viewFor(c, 'plugin')).toBeNull(); expect(viewFor(c, 'pm:0')).toBeNull();
    expect(viewFor(c, 'desconocida:1')).toBeNull();
  });
});

describe('avance hacia una condición', () => {
  const s = team.stats;
  it('proporción para mínimos y máximos, y mínimo en «todas»', () => {
    const half = { ...s, 'volume.commits': 500 } as Stats;
    expect(condProgress({ metric: 'commits', gte: 1000 }, half).ratio).toBeCloseTo(0.5, 5);
    expect(condProgress({ metric: 'commits', gte: 100 }, half)).toMatchObject({ ratio: 1, parts: [{ met: true }] });
    const slow = { ...s, 'collab.avgFirstReviewHours': 8 } as Stats;
    expect(condProgress({ metric: 'firstReviewHours', lt: 4 }, slow).ratio).toBeCloseTo(0.5, 5);
    const all = condProgress({ all: [{ metric: 'commits', gte: 1000 }, { metric: 'commits', gte: 2000 }] }, half);
    expect(all.ratio).toBeCloseTo(0.25, 5); expect(all.parts.length).toBe(2);
    expect(condProgress({ any: [{ metric: 'commits', gte: 1000 }, { metric: 'commits', gte: 600 }] }, half).ratio).toBeCloseTo(500 / 600, 5);
  });
  it('lo que depende de una fecha no tiene medidor y un dato ausente cuenta como cero', () => {
    expect(condProgress({ trivia: 'christmas' }, s)).toMatchObject({ known: false, parts: [] });
    const noReview = { ...s, 'collab.avgFirstReviewHours': null } as Stats;
    expect(condProgress({ metric: 'firstReviewHours', lt: 4 }, noReview)).toMatchObject({ ratio: 0, known: false });
  });
  it('puesto en una lista', () => {
    expect(rankOf(5, [9, 5, 3, 5])).toBe(2); expect(rankOf(9, [9, 5])).toBe(1);
  });
});

describe('el detalle no repite lo que la pantalla ya dice', () => {
  const x = ctxFor(team);
  const startsOf = (c: Ctx, b: WrappedBundle) => SLIDE_DEFS.filter((d) => b.slides.includes(d.id)).flatMap((d) => keysIn(d.html(c)));
  /** Las cifras que una vista pone en grande: el subtítulo, las métricas y el anillo. */
  const figures = (v: DetailView): string[] => {
    const f: string[] = [];
    if (v.subtitle) f.push(v.subtitle);
    for (const b of v.blocks) {
      if (b.kind === 'metrics') b.items.forEach((m) => f.push(`${m.prefix ?? ''}${m.value}${m.suffix ?? ''}`));
      if (b.kind === 'ring') f.push(b.value);
    }
    return f.filter((s) => /\d/.test(s));
  };
  it('en ninguna vista una misma cifra aparece dos veces entre cabecera, métricas y anillo', () => {
    for (const b of [team, solo]) {
      const c = ctxFor(b); const { seen } = reach(c, startsOf(c, b));
      for (const v of seen.values()) {
        const f = figures(v);
        expect(new Set(f).size, `${v.key}: ${f.join(' | ')}`).toBe(f.length);
        expect(v.subtitle, v.key).not.toBe(v.title);
      }
    }
  });
  const vals = (v: DetailView, kind: 'metrics'): number[] => v.blocks.flatMap((b) => (b.kind === kind ? b.items.map((m) => m.value) : []));
  it('lineas: no repite lo añadido ni lo borrado', () => {
    const v = viewFor(x, 'lines') as DetailView; const s = team.stats;
    expect(vals(v, 'metrics')).not.toContain(s['volume.additions']); expect(vals(v, 'metrics')).not.toContain(s['volume.deletions']);
    expect(v.title).not.toBe(x.t('s.lines.say'));
  });
  it('commit más grande: cuántas veces su media y su parte del periodo, sin lo que dice la terminal', () => {
    const v = viewFor(x, 'commit:biggest') as DetailView; const g = team.stats['code.biggest'] as NonNullable<Stats['code.biggest']>;
    expect(vals(v, 'metrics')).not.toContain(g.additions); expect(vals(v, 'metrics')).not.toContain(g.files);
    expect(vals(v, 'metrics')).not.toContain(g.deletions);
    expect(vals(v, 'metrics').length).toBeGreaterThan(0);
  });
  it('lenguaje, palabra, rasgo, racha y repositorios no repiten la cifra de su pantalla', () => {
    const s = team.stats; const l0 = s['code.languages'][0] as { name: string; pct: number };
    const ring = (v: DetailView): string[] => v.blocks.flatMap((b) => (b.kind === 'ring' ? [b.value] : []));
    const rows = (v: DetailView): string[] => v.blocks.flatMap((b) => (b.kind === 'ranking' ? b.rows.map((r) => r.value ?? '') : []));
    expect(ring(viewFor(x, `lang:${l0.name}`) as DetailView)).not.toContain(`${x.d(l0.pct)} %`);
    const word = (s['text.words'][0] as { word: string; count: number });
    expect(vals(viewFor(x, `word:${word.word}`) as DetailView, 'metrics')).not.toContain(word.count);
    for (const [id, score] of traitValues(s)) {
      const v = viewFor(x, `trait:${id}`) as DetailView;
      expect(vals(v, 'metrics'), id).not.toContain(score); expect(rows(v), id).toEqual([]);
    }
    expect((viewFor(x, 'streak') as DetailView).title).not.toMatch(/\d/);
    const repo = s['code.repos'][0] as { name: string; commits: number };
    for (const key of [`repo:${repo.name}`, 'commits']) expect(rows(viewFor(x, key) as DetailView), key).not.toContain(x.n(repo.commits));
  });
  it('personas alcanzadas y mundo: no repiten cuentas, profesorado, alumnado, sitios ni países', () => {
    const im = team.stats.impact as NonNullable<Stats['impact']>;
    const a = viewFor(x, 'impact') as DetailView; const b = viewFor(x, 'reach') as DetailView;
    for (const n of [im.accounts, im.teachers, im.students]) expect(vals(a, 'metrics')).not.toContain(n as number);
    for (const n of [im.sites, im.countries]) { expect(vals(b, 'metrics')).not.toContain(n as number); expect(vals(a, 'metrics')).not.toContain(n as number); }
  });
  it('revisiones: no repite las dadas ni las recibidas y cuenta pull requests e incidencias', () => {
    const v = viewFor(x, 'reviews') as DetailView; const s = team.stats;
    expect(vals(v, 'metrics')).not.toContain(s['collab.reviewsGiven'] as number); expect(vals(v, 'metrics')).not.toContain(s['collab.reviewsReceived'] as number);
    expect(JSON.stringify(v)).toContain('Pull requests opened');
  });
  it('plugin: no repite las cuentas de la pantalla', () => {
    const v = viewFor(x, 'plugin') as DetailView; const p = (team.stats.impact as NonNullable<Stats['impact']>).topPlugin as { accounts: number };
    expect(vals(v, 'metrics')).not.toContain(p.accounts);
  });
});

describe('entrega continua: el detalle sale de los datos reales del paquete', () => {
  const x = ctxFor(team);
  const s = team.stats;
  it('mes a mes, repositorios que más fallan y tiempo hasta volver a verde', () => {
    const v = viewFor(x, 'pipes') as DetailView;
    expect(v).not.toBeNull();
    const monthly = s['delivery.monthly'] as NonNullable<Stats['delivery.monthly']>;
    const ser = v.blocks.find((b) => b.kind === 'series');
    expect(ser && ser.kind === 'series' ? ser.points.reduce((t, p) => t + p.value, 0) : -1).toBe(s['delivery.pipelines']);
    expect(ser && ser.kind === 'series' ? ser.points.reduce((t, p) => t + (p.fail ?? 0), 0) : -1).toBe(monthly.reduce((t, m) => t + m.failed, 0));
    const repos = s['delivery.repos'] ?? [];
    const rk = v.blocks.find((b) => b.kind === 'ranking');
    if (repos.length) expect(rk && rk.kind === 'ranking' ? rk.rows.map((r) => r.label) : []).toEqual(repos.map((r) => r.name));
  });
  it('no repite el porcentaje en verde ni el total de la pantalla', () => {
    const v = viewFor(x, 'pipes') as DetailView; const text = JSON.stringify({ ...v, blocks: v.blocks.filter((b) => b.kind !== 'series') });
    expect(text).not.toContain(`${x.d(s['delivery.successPct'] as number)} %`);
    expect(vals2(v)).not.toContain(s['delivery.pipelines'] as number);
    expect(v.title).not.toContain('%');
  });
  it('sin el detalle de la entrega (paquetes anteriores) no se ofrece', () => {
    const old = structuredClone(team); delete old.stats['delivery.monthly']; delete old.stats['delivery.repos']; delete old.stats['delivery.recovery'];
    expect(viewFor(ctxFor(old), 'pipes')).toBeNull();
    const html = (SLIDE_DEFS.find((d) => d.id === 'pipes') as (typeof SLIDE_DEFS)[number]).html(ctxFor(old));
    expect(html).not.toContain('data-d="pipes"');
  });
  function vals2(v: DetailView): number[] { return v.blocks.flatMap((b) => (b.kind === 'metrics' ? b.items.map((m) => m.value) : [])); }
});

describe('sin ciclos entre elementos del mismo tipo', () => {
  const x = ctxFor(team);
  /** Tipo de una clave: `day:…` → day. */
  const kind = (k: string) => parseKey(k).kind;
  it('ninguna vista enlaza a otra del mismo tipo que ella', () => {
    const c = ctxFor(team); const starts = SLIDE_DEFS.filter((d) => team.slides.includes(d.id)).flatMap((d) => keysIn(d.html(c)));
    const { seen } = reach(c, starts);
    for (const v of seen.values()) for (const k of targets(v)) expect(kind(k), `${v.key} → ${k}`).not.toBe(kind(v.key));
  });
  it('lenguaje: repositorios donde se escribió, cada uno abre su detalle, y sin saltos entre lenguajes', () => {
    const l0 = team.stats['code.languages'][0] as { name: string };
    const v = viewFor(x, `lang:${l0.name}`) as DetailView;
    const det = (team.stats['code.langDetail'] as NonNullable<Stats['code.langDetail']>)[l0.name] as NonNullable<Stats['code.langDetail']>[string];
    const rk = v.blocks.find((b) => b.kind === 'ranking');
    expect(rk && rk.kind === 'ranking' ? rk.rows.map((r) => r.label) : []).toEqual(det.repos.map((r) => r.name));
    expect(targets(v).every((k) => k.startsWith('repo:'))).toBe(true); expect(targets(v).length).toBeGreaterThan(0);
  });
  it('lenguaje sin reparto por repositorio (paquetes anteriores): desglose sin enlaces', () => {
    const old = structuredClone(team); delete old.stats['code.langDetail'];
    const l0 = old.stats['code.languages'][0] as { name: string };
    expect(targets(viewFor(ctxFor(old), `lang:${l0.name}`) as DetailView)).toEqual([]);
  });
});
