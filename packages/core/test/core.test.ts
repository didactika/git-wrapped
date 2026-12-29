import { describe, expect, it } from 'vitest';
import {
  availableSlides, buildBundle, createT, decryptJSON, deriveKey, detectLocale, encryptJSON, evalCond, missingKeys, parseConfig,
  randomKey, resolvePeriod, rng, syntheticEvents, DEMO_PERSONA, DEFAULT_PACK, computeStats, localTime, autoRarity, mergeRulePack,
  evaluateProfile, condProgress, NEAR_MAX, NEAR_MIN_RATIO, deliveryDetail, offeredBundles,
} from '../src';

const today = new Date('2026-12-28T10:00:00Z');

describe('periodo', () => {
  it('año natural', () => {
    const p = resolvePeriod({ mode: 'calendar-year' }, today);
    expect(p.start).toBe('2026-01-01'); expect(p.end).toBe('2026-12-31'); expect(p.prevStart).toBe('2025-01-01');
  });
  it('últimos 12 meses hasta hoy', () => {
    const p = resolvePeriod({ mode: 'rolling-12-months' }, today);
    expect(p.end).toBe('2026-12-28'); expect(p.start).toBe('2025-12-29');
  });
  it('personalizado desde un día y mes', () => {
    const p = resolvePeriod({ mode: 'custom', start: '09-01', months: 12 }, today);
    expect(p.start).toBe('2026-09-01'); expect(p.end).toBe('2027-08-31');
    const q = resolvePeriod({ mode: 'custom', start: '09-01', months: 12 }, new Date('2026-03-10T00:00:00Z'));
    expect(q.start).toBe('2025-09-01');
  });
});

describe('estadísticas', () => {
  const ev = syntheticEvents(1, DEMO_PERSONA, '2024-01-01', '2026-12-31');
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, today);
  const s = computeStats(ev, period, { me: ['demo-user'] });
  it('es determinista', () => {
    const again = computeStats(syntheticEvents(1, DEMO_PERSONA, '2024-01-01', '2026-12-31'), period, { me: ['demo-user'] });
    expect(again['volume.commits']).toBe(s['volume.commits']);
  });
  it('calcula volumen y ritmo coherentes', () => {
    expect(s['volume.commits']).toBeGreaterThan(300);
    expect(s['rhythm.hours'].reduce((a, b) => a + b, 0)).toBe(s['volume.commits']);
    expect(s['volume.net']).toBe(s['volume.additions'] - s['volume.deletions']);
    expect(Object.keys(s['calendar.days']).length).toBe(s['volume.activeDays']);
    expect(s['streak.longest']).toBeGreaterThan(0);
  });
  it('respeta la zona horaria', () => {
    expect(localTime('2026-01-01T23:30:00Z', 'Europe/Madrid').date).toBe('2026-01-02');
    expect(localTime('2026-01-01T23:30:00Z', 'UTC').hour).toBe(23);
  });
  it('devuelve null donde no hay datos', () => {
    const empty = computeStats({ commits: [], pulls: [], reviews: [], issues: [], pipelines: [] }, period);
    expect(empty['collab.prsOpened']).toBeNull();
    expect(empty['delivery.successPct']).toBeNull();
    expect(empty.ext).toEqual({});
  });
});

describe('pantallas y perfil', () => {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, today);
  it('omite lo que no tiene datos (sin módulos ni CI)', () => {
    const ev = syntheticEvents(2, DEMO_PERSONA, '2026-01-01', '2026-12-31');
    ev.pipelines = [];
    const b = buildBundle({ person: { id: 'x', name: 'X', login: 'demo-user' }, events: ev, period, now: today });
    expect(b.slides).toContain('commits');
    expect(b.slides).not.toContain('pipes');
    expect(b.slides).not.toContain('people');
  });
  it('coloca las pantallas de un módulo solo si sus datos existen', () => {
    const ev = syntheticEvents(3, DEMO_PERSONA, '2026-01-01', '2026-12-31');
    ev.ext = { coffee: { cups: 12 } };
    const extraSlides = [{ id: 'coffee', act: 3, after: 'pipes', module: 'coffee', when: [{ path: 'cups', gt: 0 }] }, { id: 'mugs', act: 3, after: 'coffee', module: 'coffee', when: ['shops.0'] }];
    const b = buildBundle({ person: { id: 'x', name: 'X', login: 'demo-user' }, events: ev, period, extraSlides, now: today });
    expect(b.slides).toContain('coffee'); expect(b.slides).not.toContain('mugs');
    expect(b.slides.indexOf('coffee')).toBe(b.slides.indexOf('pipes') + 1);
    expect(availableSlides(b.stats, extraSlides)).toEqual(b.slides);
    // sin la pantalla de referencia, se coloca tras la anterior que sí existe
    ev.pipelines = [];
    const c = buildBundle({ person: { id: 'x', name: 'X', login: 'demo-user' }, events: ev, period, extraSlides, now: today });
    expect(c.slides.indexOf('coffee')).toBe(c.slides.indexOf('repos') + 1);
  });
  it('asigna un arquetipo y evalúa insignias', () => {
    const ev = syntheticEvents(4, DEMO_PERSONA, '2026-01-01', '2026-12-31');
    const b = buildBundle({ person: { id: 'x', name: 'X', login: 'demo-user' }, events: ev, period, now: today });
    expect(b.profile.archetype).not.toBeNull();
    expect(DEFAULT_PACK.archetypes.map((a) => a.id)).toContain(b.profile.archetype?.id);
  });
  it('las condiciones desconocidas se ignoran', () => {
    const s = computeStats({ commits: [], pulls: [], reviews: [], issues: [], pipelines: [] }, period);
    expect(evalCond({ metric: 'cups', gte: 10 }, s)).toBeNull();
    expect(evalCond({ any: [{ metric: 'cups', gte: 10 }, { metric: 'commits', gte: 0 }] }, s)).toBe(true);
  });
  it('rareza automática', () => {
    expect(autoRarity(1, 20)).toBe(3);
    expect(autoRarity(15, 20)).toBe(0);
  });
});

describe('insignias casi conseguidas', () => {
  const period = resolvePeriod({ mode: 'calendar-year', year: 2026 }, today);
  const base = computeStats({ commits: [], pulls: [], reviews: [], issues: [], pipelines: [] }, period);
  const withStats = (patch: Partial<typeof base>, trivia: Partial<typeof base.trivia> = {}) => ({ ...base, ...patch, trivia: { ...base.trivia, ...trivia } });

  it('con avance suficiente aparecen ordenadas por cercanía y con su avance', () => {
    const s = withStats({ 'volume.commits': 900, 'streak.longest': 27, 'volume.deletions': 7000 }, { maxRepoCommits: 80 });
    const p = evaluateProfile(s, DEFAULT_PACK);
    expect(p.near).toEqual(['fire-streak', 'thousand-nights', 'zero-to-hundred']);
    expect(p.nearProgress['fire-streak']).toBe(0.9);
    expect(p.nearProgress['thousand-nights']).toBe(0.9);
    expect(p.nearProgress['zero-to-hundred']).toBe(0.8);
    expect(p.near.every((id) => p.nearProgress[id]! >= NEAR_MIN_RATIO && p.nearProgress[id]! < 1)).toBe(true);
  });
  it('por debajo del umbral de cercanía no aparecen', () => {
    const p = evaluateProfile(withStats({ 'volume.commits': 500, 'streak.longest': 10 }), DEFAULT_PACK);
    expect(p.near).toEqual([]);
    expect(p.nearProgress).toEqual({});
  });
  it('hay un tope y se quedan las más cercanas', () => {
    const s = withStats({ 'volume.commits': 1000, 'streak.longest': 25, 'volume.deletions': 9000, 'text.maxLen': 450 }, { maxRepoCommits: 70, monthsWith20: 11 });
    const p = evaluateProfile(s, DEFAULT_PACK);
    expect(p.near).toHaveLength(NEAR_MAX);
    expect(p.near[0]).toBe('thousand-nights');
    const ratios = p.near.map((id) => p.nearProgress[id] as number);
    expect([...ratios].sort((a, b) => b - a)).toEqual(ratios);
  });
  it('las ya obtenidas, las secretas, las de calendario y las de equipo sin equipo no cuentan', () => {
    const s = withStats({ 'volume.commits': 900 }, { christmas: false, maxRepoCommits: 150 });
    const p = evaluateProfile(s, DEFAULT_PACK);
    expect(p.badges.map((b) => b.id)).toContain('zero-to-hundred');
    expect(p.near).not.toContain('zero-to-hundred');
    expect(p.near).not.toContain('santa');
    expect(p.near).not.toContain('palindrome');
  });
  it('una condición «menor que» también avanza y nunca llega a 1 sin cumplirse', () => {
    const s = withStats({ 'collab.avgFirstReviewHours': 5 });
    const p = evaluateProfile(s, DEFAULT_PACK);
    expect(p.near).toContain('lightning-review');
    expect(p.nearProgress['lightning-review']).toBe(0.8);
    expect(condProgress({ metric: 'commits', gt: 10 }, withStats({ 'volume.commits': 10 })).ratio).toBeLessThan(1);
  });
});

describe('cifrado', () => {
  it('cifra y descifra', async () => {
    const key = randomKey();
    const blob = await encryptJSON({ a: 1, b: 'ñ' }, key, 'f1');
    expect(await decryptJSON(blob, key, 'f1')).toEqual({ a: 1, b: 'ñ' });
  });
  it('falla con otra clave', async () => {
    const blob = await encryptJSON({ a: 1 }, randomKey(), 'f1');
    await expect(decryptJSON(blob, randomKey(), 'f1')).rejects.toThrow();
  });
  it('deriva claves distintas por persona', async () => {
    const m = randomKey();
    expect(await deriveKey(m, 'a')).not.toBe(await deriveKey(m, 'b'));
    expect(await deriveKey(m, 'a')).toBe(await deriveKey(m, 'a'));
  });
});

describe('idiomas', () => {
  const dicts = { en: { hi: 'Hi {name}', n_one: '{n} commit', n_other: '{n} commits', only_en: 'Only' }, es: { hi: 'Hola {name}', n_one: '{n} commit', n_other: '{n} commits' } };
  it('detecta el idioma del navegador', () => {
    expect(detectLocale(['es-ES', 'en'], ['en', 'es'])).toBe('es');
    expect(detectLocale(['fr-FR'], ['en', 'es'])).toBe('en');
  });
  it('interpola, pluraliza y cae al idioma de reserva', () => {
    const t = createT(dicts, 'es');
    expect(t('hi', { name: 'Ana' })).toBe('Hola Ana');
    expect(t('n', { n: 1 })).toBe('1 commit');
    expect(t('n', { n: 5 })).toBe('5 commits');
    expect(t('only_en')).toBe('Only');
    expect(t('nope')).toBe('nope');
  });
  it('lista las cadenas que faltan', () => {
    expect(missingKeys(dicts, 'es')).toEqual(['only_en']);
  });
});

describe('configuración', () => {
  it('lee YAML y aplica valores por defecto', () => {
    const c = parseConfig('title: Demo\nsources:\n  - type: github\n    org: didactika\n');
    expect(c.period.mode).toBe('calendar-year');
    expect(c.visibility).toBe('public');
    expect(c.sources[0]).toMatchObject({ type: 'github', org: 'didactika' });
  });
  it('rechaza una configuración inválida', () => {
    expect(() => parseConfig('period:\n  mode: nope\n')).toThrow();
  });
  it('rng determinista', () => {
    const a = rng(5); const b = rng(5);
    expect(a()).toBe(b());
  });
});

describe('reglas propias', () => {
  it('se añaden a las de serie y una con el mismo id la sustituye', () => {
    const custom = { badges: [{ id: 'palindrome', icon: 'star', rarity: 3 as const, when: { metric: 'commits' as const, gte: 1 } }, { id: 'nueva', icon: 'bolt', rarity: 1 as const, when: { metric: 'streak' as const, gte: 3 } }] };
    const m = mergeRulePack(DEFAULT_PACK, custom);
    expect(m.badges.length).toBe(DEFAULT_PACK.badges.length + 1);
    expect(m.badges.find((b) => b.id === 'palindrome')?.icon).toBe('star');
    expect(mergeRulePack(DEFAULT_PACK, { replace_defaults: true, badges: [] }).archetypes).toEqual([]);
  });
});
describe('entrega continua en detalle', () => {
  const p = (repo: string, date: string, status: 'success' | 'failed' | 'other', durationSec?: number) => ({ repo, date, status, durationSec });
  it('sin pipelines no hay detalle', () => {
    expect(deliveryDetail([])).toEqual({ 'delivery.monthly': null, 'delivery.repos': null, 'delivery.recovery': null, 'delivery.avgDurationSec': null });
  });
  it('cuenta por mes, ordena los repositorios por fallos y mide el tiempo hasta volver a verde', () => {
    const d = deliveryDetail([
      p('a', '2026-01-10T10:00:00Z', 'success', 100), p('a', '2026-01-11T10:00:00Z', 'failed', 300), p('a', '2026-01-11T12:00:00Z', 'failed'), p('a', '2026-01-11T16:00:00Z', 'success', 200),
      p('b', '2026-02-01T00:00:00Z', 'failed'), p('b', '2026-02-02T00:00:00Z', 'success'), p('c', '2026-02-03T00:00:00Z', 'other'),
    ]);
    expect(d['delivery.monthly']).toEqual([{ month: '2026-01', ok: 2, failed: 2 }, { month: '2026-02', ok: 1, failed: 1 }]);
    expect(d['delivery.repos']).toEqual([{ name: 'a', runs: 4, failed: 2 }, { name: 'b', runs: 2, failed: 1 }]);
    // a: roto desde las 10:00 hasta las 16:00 del día 11 (6 h); b: 24 h
    expect(d['delivery.recovery']).toEqual({ count: 2, avgHours: 15, medianHours: 15, fastestHours: 6, slowestHours: 24 });
    expect(d['delivery.avgDurationSec']).toBe(200);
  });
  it('un fallo que no se arregla no cuenta como recuperación', () => {
    expect(deliveryDetail([p('a', '2026-03-01T00:00:00Z', 'failed')])['delivery.recovery']).toBeNull();
  });
});

describe('detalle de lenguajes', () => {
  it('repositorios y líneas por mes de cada lenguaje, coherentes con el total', () => {
    const ev = syntheticEvents(3, DEMO_PERSONA, '2026-01-01', '2026-12-31');
    const b = buildBundle({ person: { id: 'x', name: 'X', login: 'demo-user' }, events: ev, period: resolvePeriod({ mode: 'calendar-year', year: 2026 }, today), now: today });
    const det = b.stats['code.langDetail'] as NonNullable<typeof b.stats['code.langDetail']>;
    for (const l of b.stats['code.languages']) {
      const d = det[l.name] as NonNullable<typeof det[string]>;
      expect(d.monthly.reduce((t, m) => t + m.lines, 0)).toBe(l.lines);
      expect(d.repos.length).toBeGreaterThan(0); expect(d.repos[0]!.lines).toBeGreaterThanOrEqual(d.repos[d.repos.length - 1]!.lines);
    }
  });
});

describe('cambio de año', () => {
  const year = (at: string, tz: string, extra: { rollover?: string; year?: number } = {}) => resolvePeriod({ mode: 'calendar-year', ...extra }, new Date(at), tz).label;

  it.each([
    ['2026-12-31T22:30:00Z', 'Europe/Madrid', '2026'],      // 31 de diciembre, 23:30 en Madrid
    ['2027-01-01T05:00:00Z', 'Europe/Madrid', '2026'],
    ['2027-01-01T05:00:00Z', 'America/New_York', '2026'],
    ['2027-01-01T05:00:00Z', 'America/Los_Angeles', '2026'], // allí aún es 31 de diciembre
    ['2027-01-31T12:00:00Z', 'Europe/Madrid', '2026'],
    ['2027-01-31T23:30:00Z', 'Europe/Madrid', '2027'],       // en Madrid ya es 1 de febrero
    ['2027-01-31T23:30:00Z', 'UTC', '2026'],
    ['2027-02-01T04:59:00Z', 'America/New_York', '2026'],    // 31 de enero, 23:59
    ['2027-02-01T05:00:00Z', 'America/New_York', '2027'],
    ['2027-02-01T12:00:00Z', 'Europe/Madrid', '2027'],
  ])('%s en %s es el Wrapped de %s', (at, tz, expected) => {
    expect(year(at, tz)).toBe(expected);
  });

  it.each([
    ['2026-12-31T23:30:00Z', 'Europe/Madrid', '2027'],       // ya es 1 de enero en Madrid
    ['2026-12-31T23:30:00Z', 'America/New_York', '2026'],
    ['2027-01-01T05:00:00Z', 'America/Los_Angeles', '2026'],
    ['2027-01-01T12:00:00Z', 'UTC', '2027'],
  ])('con «01-01», %s en %s es %s', (at, tz, expected) => {
    expect(year(at, tz, { rollover: '01-01' })).toBe(expected);
  });

  it('un año escrito no cambia con la fecha', () => {
    expect(year('2027-01-01T12:00:00Z', 'UTC', { year: 2027 })).toBe('2027');
    expect(year('2027-06-01T12:00:00Z', 'UTC', { year: 2025 })).toBe('2025');
  });

  it('valida el día y usa el 1 de febrero si no se dice', () => {
    const cfg = (rollover?: string) => parseConfig(`title: T\nperiod: { mode: calendar-year${rollover === undefined ? '' : `, rollover: "${rollover}"`} }\n`);
    expect(cfg().period.rollover).toBe('02-01');
    expect(cfg('03-15').period.rollover).toBe('03-15');
    for (const bad of ['13-01', '02-29', '02-30', '2-1', '2027-02-01', '']) expect(() => cfg(bad), bad).toThrow(/MM-DD/);
  });

  it('un año sin nada no se ofrece y el actual es el último con datos', () => {
    const bundle = (y: number, events = syntheticEvents(1, DEMO_PERSONA, `${y}-01-01`, `${y}-12-31`)) => buildBundle({ person: { id: 'a', name: 'A' }, events, period: resolvePeriod({ mode: 'calendar-year', year: y }, today) });
    const empty = { commits: [], pulls: [], reviews: [], issues: [], pipelines: [], sources: [] };
    const main = resolvePeriod({ mode: 'calendar-year' }, new Date('2027-01-01T12:00:00Z'));
    const both = offeredBundles([bundle(2027, empty), bundle(2025), bundle(2026)], main)!;
    expect(Object.keys(both.bundles)).toEqual(['2025', '2026']);
    expect(both.current).toBe('2026');
    expect(offeredBundles([bundle(2025), bundle(2026, empty)], main)!.current).toBe('2025');
    expect(offeredBundles([bundle(2026), bundle(2027)], main)!.current).toBe('2026');
    expect(offeredBundles([bundle(2026, empty)], main)).toBeNull();
  });
});
