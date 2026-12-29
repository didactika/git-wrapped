import { DEFAULT_PACK, condProgress, type BadgeRule, type CondPart, type MetricId, type Stats } from '@git-wrapped/core';

// El avance hacia una condición vive en el núcleo (lo usa también la evaluación del perfil); se reexporta para la web.
export { condProgress };
import { addDays, dayLabel, dayLong, label, monthLong, monthName, periodMonths, weekdayOf, weekdayShort, type Ctx } from './ctx';
import { chips, keyOf, list, metrics, parseKey, progress, ranking, ring, series, text, langTone, type DetailView, type Metric, type Part, type Point, type Row } from './model';

/*
 * Constructores de vistas de detalle. Todo sale del paquete de datos de la persona (`Ctx`): si un dato no existe,
 * la vista no existe (devuelve null) y la pantalla no ofrece esa interacción. Sin DOM: se puede probar en Node.
 */

const round1 = (v: number) => Math.round(v * 10) / 10;
const pctOf = (part: number, total: number) => (total > 0 ? round1((part / total) * 100) : 0);
const daysOf = (s: Stats): [string, number][] => Object.entries(s['calendar.days']).filter(([, v]) => v > 0);
const commitsWord = (x: Ctx, n: number) => x.t('u.commits', { n });
const sameMonthDays = (s: Stats, ym: string): [string, number][] => daysOf(s).filter(([d]) => d.startsWith(ym));

/** Posición (1 = la mayor) de `value` en una lista de valores. */
export const rankOf = (value: number, all: number[]): number => 1 + all.filter((v) => v > value).length;

// ───────────────────────────── días, meses y horas ─────────────────────────────

export function dayView(x: Ctx, iso: string): DetailView | null {
  const { s } = x; const days = s['calendar.days']; const c = days[iso] ?? 0;
  if (c <= 0) return null;
  const all = daysOf(s); const total = s['volume.commits']; const max = Math.max(...all.map(([, v]) => v));
  const avg = total / Math.max(1, s['volume.activeDays']);
  const rank = rankOf(c, all.map(([, v]) => v));
  const wd = weekdayOf(iso); const monday = addDays(iso, -wd);
  const week: Point[] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i); const v = days[d] ?? 0;
    return { label: weekdayShort(x.locale, d).slice(0, 2), value: v, text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`, current: d === iso };
  });
  const tags = [
    ...(s['calendar.busiest']?.date === iso ? [{ label: x.t('d.day.busiest'), on: true }] : []),
    ...(s['streak.start'] && s['streak.end'] && iso >= s['streak.start'] && iso <= s['streak.end'] ? [{ label: x.t('d.day.streak', { n: s['streak.longest'] })}] : []),
    ...(wd >= 5 ? [{ label: x.t('d.day.weekend') }] : []),
    ...(c > avg * 1.5 ? [{ label: x.t('d.day.above') }] : []),
  ];
  const busiest = s['calendar.busiest']?.date === iso;
  const second = Math.max(0, ...all.filter(([d]) => d !== iso).map(([, v]) => v));
  const share: Metric = { label: x.t('d.day.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' };
  const ym = iso.slice(0, 7); const monthTotal = sameMonthDays(s, ym).reduce((t, [, v]) => t + v, 0);
  return {
    key: keyOf('day', iso), kicker: x.t('d.kicker.day'), title: dayLong(x.locale, iso), icon: 'cal',
    blocks: [
      ...(busiest
        ? [metrics({ label: x.t('d.day.vsAvg'), value: round1(c / avg), decimals: 1, prefix: '×' }, share, ...(c > second && second > 0 ? [{ label: x.t('d.day.lead'), value: c - second, prefix: '+' }] : []))]
        : [
          metrics({ label: x.t('u.commitsWord'), value: c }, share, { label: x.t('d.day.rank'), value: rank, prefix: '#', note: x.t('d.day.ofDays', { n: all.length }) }),
          ring(c / max, `${Math.round((c / max) * 100)} %`, x.t('d.day.vsBest')),
        ]),
      ...(tags.length ? [chips(tags)] : []),
      series(week, x.t('d.day.week')),
      list([{ label: monthLong(x.locale, ym), value: commitsWord(x, monthTotal), to: keyOf('month', ym) }], x.t('d.day.inMonth')),
    ],
  };
}

export function monthView(x: Ctx, ym: string): DetailView | null {
  const { s } = x; const months = periodMonths(x.b); const by = new Map(s['volume.monthly'].map((m) => [m.month, m.commits]));
  const c = by.get(ym) ?? 0;
  if (c <= 0 || !months.includes(ym)) return null;
  const total = s['volume.commits']; const inMonth = sameMonthDays(s, ym);
  const [y, m] = ym.split('-').map(Number) as [number, number]; const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const daily: Point[] = Array.from({ length: nDays }, (_, i) => {
    const d = `${ym}-${String(i + 1).padStart(2, '0')}`; const v = s['calendar.days'][d] ?? 0;
    return { label: String(i + 1), value: v, text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`, to: v > 0 ? keyOf('day', d) : undefined };
  });
  const top = [...inMonth].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  const prev = months[months.indexOf(ym) - 1]; const pv = prev ? (by.get(prev) ?? 0) : 0;
  const delta = pv > 0 ? Math.round(((c - pv) / pv) * 100) : null;
  const mx = Math.max(...months.map((k) => by.get(k) ?? 0));
  const items: Metric[] = [{ label: x.t('u.commitsWord'), value: c }, { label: x.t('d.month.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' }, { label: x.t('d.month.active'), value: inMonth.length, note: x.t('d.month.ofDays', { n: nDays }) }];
  if (delta !== null) items.push({ label: x.t('d.month.vsPrev'), value: delta, prefix: delta > 0 ? '+' : '', suffix: ' %' });
  return {
    key: keyOf('month', ym), kicker: x.t('d.kicker.month'), title: monthLong(x.locale, ym), icon: 'cal',
    blocks: [
      metrics(...items),
      ...(c === mx ? [chips([{ label: x.t('d.month.best'), on: true }])] : []),
      series(daily, x.t('d.month.daily')),
      ranking(top.map(([d, v], i) => ({ label: dayLabel(x.locale, d), value: commitsWord(x, v), share: v / (top[0]?.[1] ?? 1), to: keyOf('day', d), lead: String(i + 1) })), x.t('d.month.top')),
    ],
  };
}

const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
export function hourView(x: Ctx, arg: string): DetailView | null {
  const { s } = x; const h = Number(arg); const hours = s['rhythm.hours'];
  if (!Number.isInteger(h) || h < 0 || h > 23 || !((hours[h] ?? 0) > 0)) return null;
  const c = hours[h] as number; const total = hours.reduce((t, v) => t + v, 0); const max = Math.max(...hours);
  const part = h >= 21 || h < 5 ? 'night' : h < 8 ? 'dawn' : h < 13 ? 'morning' : h < 21 ? 'afternoon' : 'night';
  const points: Point[] = hours.map((v, i) => ({ label: String(i).padStart(2, '0'), value: v, text: `${hh(i)} · ${commitsWord(x, v)}`, current: i === h }));
  return {
    key: keyOf('hour', arg), kicker: x.t('d.kicker.hour'), title: `${hh(h)} – ${hh((h + 1) % 24)}`, subtitle: x.t('d.hour.' + part), icon: 'sun',
    blocks: [
      metrics({ label: x.t('u.commitsWord'), value: c }, { label: x.t('d.hour.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' }, { label: x.t('d.day.rank'), value: rankOf(c, hours), prefix: '#', note: x.t('d.hour.ofHours', { n: hours.filter((v) => v > 0).length }) }),
      ring(c / max, `${Math.round((c / max) * 100)} %`, x.t('d.hour.vsPeak')),
      ...(s['rhythm.peakHour'] === h ? [chips([{ label: x.t('s.clock.peak'), on: true }])] : []),
      series(points, x.t('d.hour.all')),
    ],
  };
}

// ───────────────────────────── código ─────────────────────────────

export function langView(x: Ctx, name: string): DetailView | null {
  const langs = x.s['code.languages']; const i = langs.findIndex((l) => l.name === name);
  if (i < 0) return null;
  const l = langs[i] as (typeof langs)[number]; const max = Math.max(...langs.map((v) => v.lines), 1);
  const top = langs[0] as (typeof langs)[number];
  const det = x.s['code.langDetail']?.[name];
  const blocks: DetailView['blocks'] = [
    metrics({ label: x.t('d.lang.lines'), value: l.lines }, { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.lang.ofLangs', { n: langs.length }) }, ...(i > 0 && l.lines > 0 ? [{ label: x.t('d.lang.vsTop', { name: top.name }), value: pctOf(l.lines, top.lines), decimals: 1, suffix: ' %' }] : [])),
  ];
  if (det) {
    // Evolución por mes y repositorios donde se escribió; cada repositorio abre su propio detalle.
    const months = periodMonths(x.b); const by = new Map(det.monthly.map((m) => [m.month, m.lines]));
    const active = months.filter((m) => (by.get(m) ?? 0) > 0).length;
    if (active > 0) blocks.push(ring(active / months.length, `${active} / ${months.length}`, x.t('d.lang.monthsActive')));
    if (months.filter((m) => (by.get(m) ?? 0) > 0).length > 1) blocks.push(series(months.map((m) => ({ label: monthName(x.locale, m).slice(0, 3), value: by.get(m) ?? 0, text: `${monthLong(x.locale, m)} · ${x.t('d.lang.linesN', { n: x.n(by.get(m) ?? 0) })}` })), x.t('d.lang.byMonth')));
    const rmax = Math.max(1, ...det.repos.map((r) => r.lines)); const known = new Set(x.s['code.repos'].map((r) => r.name));
    if (det.repos.length) blocks.push(ranking(det.repos.map((r, k) => ({ label: r.name, value: x.t('d.lang.linesN', { n: x.n(r.lines) }), sub: `${x.d(pctOf(r.lines, l.lines))} %`, share: r.lines / rmax, to: known.has(r.name) ? keyOf('repo', r.name) : undefined, lead: String(k + 1) })), x.t('d.lang.repos')));
  } else {
    // Sin el reparto por repositorio (paquetes anteriores): cómo se compara con los lenguajes cercanos, sin enlaces entre lenguajes.
    blocks.push(ranking(langs.slice(0, 8).map((v, k) => ({ label: v.name, value: x.t('d.lang.linesN', { n: x.n(v.lines) }), share: v.lines / max, current: v.name === name, lead: String(k + 1) })), x.t('d.lang.all')));
  }
  if (x.s['code.languagesEstimated']) blocks.push(text(x.t('s.languages.estimated')));
  return { key: keyOf('lang', name), kicker: x.t('d.kicker.lang'), title: l.name, icon: 'triple', tone: langTone(i), blocks };
}

export function otherLangsView(x: Ctx): DetailView | null {
  const rest = x.s['code.languages'].slice(5);
  if (!rest.length) return null;
  const max = Math.max(...rest.map((v) => v.lines), 1); const sum = rest.reduce((t, v) => t + v.lines, 0);
  const first = rest[0] as (typeof rest)[number];
  return {
    key: 'langs:other', kicker: x.t('d.kicker.lang'), title: x.t('s.languages.other'), icon: 'triple', tone: 'slate',
    blocks: [
      metrics({ label: x.t('d.lang.lines'), value: sum }, { label: x.t('d.other.count'), value: rest.length }),
      ring(first.lines / Math.max(1, sum), `${x.d(pctOf(first.lines, sum))} %`, x.t('d.other.top', { name: first.name })),
      ranking(rest.slice(0, 10).map((v, k) => ({ label: v.name, value: `${x.d(v.pct)} %`, sub: x.t('d.lang.linesN', { n: x.n(v.lines) }), share: v.lines / max, to: keyOf('lang', v.name), lead: String(k + 6) }))),
    ],
  };
}

export function repoView(x: Ctx, name: string): DetailView | null {
  const repos = x.s['code.repos']; const i = repos.findIndex((r) => r.name === name);
  if (i < 0) return null;
  const r = repos[i] as (typeof repos)[number]; const total = x.s['volume.commits']; const amax = Math.max(...repos.map((v) => v.additions), 1);
  const big = x.s['code.biggest'];
  const rows: Row[] = [];
  const ld = x.s['code.langDetail'];
  const inRepo = ld ? Object.entries(ld).map(([lang, d]) => ({ lang, lines: d.repos.find((q) => q.name === name)?.lines ?? 0 })).filter((v) => v.lines > 0).sort((a, b) => b.lines - a.lines) : [];
  const imax = Math.max(1, ...inRepo.map((v) => v.lines));
  if (big && big.repo === name) rows.push({ label: big.message, sub: `${dayLabel(x.locale, big.date)} · +${x.n(big.additions)} −${x.n(big.deletions)}`});
  return {
    key: keyOf('repo', name), kicker: x.t('d.kicker.repo'), title: r.name, icon: 'tag',
    blocks: [
      metrics({ label: x.t('d.repo.added'), value: r.additions, prefix: '+' }, { label: x.t('d.repo.avg'), value: r.commits ? Math.round(r.additions / r.commits) : 0, note: x.t('d.repo.perCommit') }, { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.repo.ofRepos', { n: repos.length }) }),
      ring(r.commits / Math.max(1, total), `${x.d(pctOf(r.commits, total))} %`, x.t('d.repo.ofCommits')),
      ...(inRepo.length ? [ranking(inRepo.map((v, k) => ({ label: v.lang, value: x.t('d.lang.linesN', { n: x.n(v.lines) }), share: v.lines / imax, lead: String(k + 1) })), x.t('d.repo.langs'))] : []),
      ranking(repos.slice(0, 8).map((v, k) => ({ label: v.name, value: `+${x.n(v.additions)}`, share: v.additions / amax, current: v.name === name, lead: String(k + 1) })), x.t('d.lines.byRepo')),
      ...(rows.length ? [list(rows, x.t('d.repo.biggest'))] : []),
    ],
  };
}

/** El commit más grande: lo que la pantalla no dice (borrados, tamaño frente a su media, parte de todo el periodo). */
export function commitView(x: Ctx): DetailView | null {
  const g = x.s['code.biggest'];
  if (!g) return null;
  const size = g.additions + g.deletions; const periodLines = x.s['volume.additions'] + x.s['volume.deletions'];
  const avg = x.s['code.avgLines'];
  const rows: Row[] = [{ label: g.repo, sub: x.t('d.kicker.repo'), to: x.s['code.repos'].some((r) => r.name === g.repo) ? keyOf('repo', g.repo) : undefined }];
  if ((x.s['calendar.days'][g.date.slice(0, 10)] ?? 0) > 0) rows.push({ label: dayLong(x.locale, g.date.slice(0, 10)), sub: x.t('d.kicker.day'), to: keyOf('day', g.date.slice(0, 10)) });
  return {
    key: 'commit:biggest', kicker: x.t('d.kicker.commit'), title: g.message, subtitle: `${g.sha.slice(0, 8)} · ${dayLabel(x.locale, g.date)}`, icon: 'bolt',
    blocks: [
      metrics(...(avg > 0 ? [{ label: x.t('d.commit.vsAvg'), value: round1(size / avg), decimals: 1, prefix: '×' }] : []), { label: x.t('d.commit.ofPeriod'), value: pctOf(size, periodLines), decimals: 1, suffix: ' %' }),
      ring(g.additions / Math.max(1, size), `${Math.round((g.additions / Math.max(1, size)) * 100)} %`, x.t('d.commit.added')),
      list(rows, x.t('d.commit.where')),
    ],
  };
}

/** Las líneas, por dentro: cuánto se borra por cada cien que se escriben, el tamaño típico de un cambio y dónde se escribió más. */
export function linesView(x: Ctx): DetailView | null {
  const { s } = x; const a = s['volume.additions']; const d = s['volume.deletions'];
  if (a + d <= 0) return null;
  const repos = [...s['code.repos']].sort((p, q) => q.additions - p.additions).slice(0, 6); const max = Math.max(1, ...repos.map((r) => r.additions));
  const big = s['code.biggest'];
  return {
    key: 'lines', kicker: x.t('slide.lines'), title: x.t('d.lines.title'), icon: 'eraser',
    blocks: [
      metrics({ label: x.t('d.lines.avg'), value: s['code.avgLines'], note: x.t('d.repo.perCommit') }, { label: x.t('d.lines.files'), value: s['volume.files'] }, ...(s['volume.commits'] ? [{ label: x.t('d.lines.netPer'), value: round1(s['volume.net'] / s['volume.commits']), decimals: 1, prefix: s['volume.net'] >= 0 ? '+' : '', note: x.t('d.repo.perCommit') }] : [])),
      ring(Math.min(1, d / Math.max(1, a)), `${Math.round((d / Math.max(1, a)) * 100)}`, x.t('d.lines.ratio')),
      ranking(repos.map((r, k) => ({ label: r.name, value: `+${x.n(r.additions)}`, share: r.additions / max, to: keyOf('repo', r.name), lead: String(k + 1) })), x.t('d.lines.byRepo')),
      ...(big ? [list([{ label: big.message, sub: `${big.repo} · ${dayLabel(x.locale, big.date)}`, to: 'commit:biggest' }], x.t('d.repo.biggest'))] : []),
    ],
  };
}

// ───────────────────────────── ritmo ─────────────────────────────

/** Los commits desde todos los ángulos: semana, horas, repositorios y tipos de cambio. */
export function commitsView(x: Ctx): DetailView | null {
  const { s } = x; const n = s['volume.commits'];
  if (n <= 0) return null;
  const wd = s['rhythm.weekdays']; const wdMax = Math.max(1, ...wd); const wdBest = wd.indexOf(Math.max(...wd));
  const monday = '2024-01-01';
  const week: Point[] = wd.map((v, i) => { const d = addDays(monday, i); const name = new Intl.DateTimeFormat(x.locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`)); return { label: weekdayShort(x.locale, d).slice(0, 2), value: v, text: `${name} · ${commitsWord(x, v)}`, current: i === wdBest }; });
  const hours = s['rhythm.hours']; const hmax = Math.max(1, ...hours);
  const hp: Point[] = hours.map((v, i) => ({ label: String(i).padStart(2, '0'), value: v, text: `${hh(i)} · ${commitsWord(x, v)}`, to: v > 0 ? keyOf('hour', String(i)) : undefined, current: v === hmax }));
  const repos = s['code.repos'].slice(0, 5); const rmax = Math.max(1, ...repos.map((r) => r.commits));
  const types = s['text.types']; const kinds: [string, number][] = (['feat', 'fix', 'docs', 'refactor', 'other'] as const).map((k) => [k, types[k]] as [string, number]).filter(([, v]) => v > 0);
  const tmax = Math.max(1, ...kinds.map(([, v]) => v));
  return {
    key: 'commits', kicker: x.t('slide.commits'), title: x.t('d.commits.title'), icon: 'triple',
    blocks: [
      metrics({ label: x.t('d.commits.perActive'), value: round1(n / Math.max(1, s['volume.activeDays'])), decimals: 1 }, { label: x.t('d.commits.weekend'), value: s['rhythm.weekendPct'], decimals: 1, suffix: ' %' }, { label: x.t('d.commits.msgLen'), value: s['text.avgLen'], note: x.t('d.commits.chars') }),
      series(week, x.t('d.commits.week')),
      series(hp, x.t('d.hour.all')),
      ranking(repos.map((r, k) => ({ label: r.name, value: `${x.d(pctOf(r.commits, n))} %`, share: r.commits / rmax, to: keyOf('repo', r.name), lead: String(k + 1) })), x.t('d.repo.all')),
      ...(kinds.length ? [ranking(kinds.map(([k, v]) => ({ label: x.t('d.type.' + k), value: `${x.d(pctOf(v, n))} %`, share: v / tmax })), x.t('d.commits.types'))] : []),
    ],
  };
}

export function streakView(x: Ctx): DetailView | null {
  const { s } = x; const a = s['streak.start']; const b = s['streak.end'];
  if (!a || !b || s['streak.longest'] < 2) return null;
  const pts: Point[] = [];
  for (let d = a; d <= b && pts.length < 62; d = addDays(d, 1)) { const v = s['calendar.days'][d] ?? 0; pts.push({ label: String(Number(d.slice(8))), value: v, text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`, to: v > 0 ? keyOf('day', d) : undefined }); }
  const sum = pts.reduce((t, p) => t + p.value, 0);
  const best = pts.reduce((m, p, i) => (p.value > (pts[m] as Point).value ? i : m), 0);
  const bestDay = addDays(a, best);
  return {
    key: 'streak', kicker: x.t('s.streak.k'), title: x.t('d.streak.title'), icon: 'flame',
    blocks: [
      metrics({ label: x.t('u.commitsWord'), value: sum }, { label: x.t('d.streak.avg'), value: round1(sum / Math.max(1, pts.length)), decimals: 1, note: x.t('d.streak.perDay') }, { label: x.t('d.streak.best'), value: (pts[best] as Point).value, note: dayLabel(x.locale, bestDay) }),
      ring(Math.min(1, s['streak.longest'] / Math.max(1, s['volume.activeDays'])), `${x.d(pctOf(s['streak.longest'], s['volume.activeDays']))} %`, x.t('d.streak.ofActive')),
      series(pts, x.t('d.streak.days')),
    ],
  };
}

export function wordView(x: Ctx, word: string): DetailView | null {
  const w = x.s['text.words']; const i = w.findIndex((v) => v.word === word);
  if (i < 0) return null;
  const total = w.reduce((t, v) => t + v.count, 0); const max = Math.max(...w.map((v) => v.count), 1);
  const count = (w[i] as (typeof w)[number]).count;
  const other = w[i === 0 ? 1 : i - 1];
  const gap = other ? Math.abs(count - other.count) : 0;
  return {
    key: keyOf('word', word), kicker: x.t('d.kicker.word'), title: word, icon: 'book',
    blocks: [
      metrics({ label: x.t('d.word.share'), value: pctOf(count, total), decimals: 1, suffix: ' %' }, { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.word.ofWords', { n: w.length }) }, ...(other && gap > 0 ? [{ label: x.t(i === 0 ? 'd.word.ahead' : 'd.word.behind', { word: other.word }), value: gap }] : [])),
      ranking(w.slice(0, 8).map((v, k) => ({ label: v.word, value: x.n(v.count), share: v.count / max, current: v.word === word, lead: String(k + 1) })), x.t('d.word.all')),
    ],
  };
}

// ───────────────────────────── impacto ─────────────────────────────

const per = (a: number, b: number): number => (b > 0 ? round1(a / b) : 0);

/** La gente alcanzada, por dentro: lo que la pantalla no cuenta (cursos, acciones, horas, reparto entre profesorado y alumnado). */
export function impactView(x: Ctx): DetailView | null {
  const im = x.s.impact;
  if (!im) return null;
  const items: Metric[] = [
    ...(im.courses ? [{ label: x.t('d.impact.courses'), value: im.courses }] : []),
    ...(im.actions ? [{ label: x.t('d.impact.actions'), value: im.actions }] : []),
    ...(im.hoursCovered ? [{ label: x.t('d.impact.hours'), value: im.hoursCovered }] : []),
    ...(im.courses && im.accounts ? [{ label: x.t('d.impact.perCourse'), value: per(im.accounts, im.courses), decimals: 1 }] : []),
  ];
  const blocks: DetailView['blocks'] = [
    ...(items.length ? [metrics(...items.slice(0, 4))] : []),
    ...(im.teachers && im.accounts ? [ring(im.teachers / im.accounts, `${x.d(pctOf(im.teachers, im.accounts))} %`, x.t('d.impact.teachersShare'))] : []),
    ...(im.topPlugin ? [list([{ label: im.topPlugin.name, to: 'plugin' }], x.t('slide.plugin'))] : []),
  ];
  if (!blocks.length) return null;
  return { key: 'impact', kicker: x.t('act.3'), title: x.t('d.impact.title'), icon: 'globe', blocks };
}

/** El alcance geográfico, por dentro: cuánto pesa cada sitio y cada país. */
export function reachView(x: Ctx): DetailView | null {
  const im = x.s.impact;
  if (!im || !im.sites) return null;
  const items: Metric[] = [
    { label: x.t('d.reach.perSite'), value: per(im.accounts, im.sites), decimals: 1 },
    ...(im.countries ? [{ label: x.t('d.reach.sitesPerCountry'), value: per(im.sites, im.countries), decimals: 1 }] : []),
    ...(im.courses ? [{ label: x.t('d.reach.coursesPerSite'), value: per(im.courses, im.sites), decimals: 1 }] : []),
    ...(im.actions ? [{ label: x.t('d.reach.actionsPerAccount'), value: per(im.actions, im.accounts), decimals: 1 }] : []),
  ];
  return {
    key: 'reach', kicker: x.t('s.globe.k'), title: x.t('d.reach.title'), icon: 'globe',
    blocks: [
      metrics(...items.slice(0, 4)),
      ...(im.topPlugin ? [list([{ label: im.topPlugin.name, to: 'plugin' }], x.t('slide.plugin'))] : []),
    ],
  };
}

export function pluginView(x: Ctx): DetailView | null {
  const p = x.s.impact?.topPlugin;
  if (!p) return null;
  const m = p.monthly; const months = periodMonths(x.b); const named = m.length === months.length;
  const pts: Point[] = m.map((v, i) => { const lab = named ? monthName(x.locale, months[i] as string) : String(i + 1); return { label: lab.slice(0, 3), value: v, text: `${named ? monthLong(x.locale, months[i] as string) : lab} · ${x.n(v)}`, to: keyOf('pm', String(i)) }; });
  const first = m[0] ?? 0; const last = m[m.length - 1] ?? 0;
  const best = m.length ? m.indexOf(Math.max(...m)) : -1;
  const items: Metric[] = [
    ...(m.length > 1 && first > 0 ? [{ label: x.t('d.plugin.growth'), value: Math.round(((last - first) / first) * 100), prefix: last >= first ? '+' : '', suffix: ' %' }] : []),
    ...(best >= 0 ? [{ label: x.t('d.plugin.best'), value: m[best] as number, note: named ? monthLong(x.locale, months[best] as string) : `#${best + 1}` }] : []),
    ...(m.length ? [{ label: x.t('d.plugin.avg'), value: Math.round(m.reduce((t, v) => t + v, 0) / m.length), note: x.t('d.plugin.perMonth') }] : []),
  ];
  if (!items.length && m.length < 2) return null;
  return {
    key: 'plugin', kicker: x.t('s.plugin.k'), title: p.name, icon: 'bolt',
    blocks: [
      ...(items.length ? [metrics(...items)] : []),
      ...(m.length > 1 ? [series(pts, x.t('s.plugin.alt'), 'line')] : []),
    ],
  };
}

export function pluginMonthView(x: Ctx, arg: string): DetailView | null {
  const p = x.s.impact?.topPlugin; const i = Number(arg);
  if (!p || !Number.isInteger(i) || i < 0 || i >= p.monthly.length) return null;
  const m = p.monthly; const months = periodMonths(x.b); const named = m.length === months.length; const v = m[i] as number; const prev = i > 0 ? (m[i - 1] as number) : null;
  const title = named ? monthLong(x.locale, months[i] as string) : `#${i + 1}`;
  const items: Metric[] = [{ label: x.t('d.impact.accounts'), value: v }, { label: x.t('d.pm.ofMax'), value: pctOf(v, Math.max(...m, 1)), decimals: 1, suffix: ' %' }];
  if (prev && prev > 0) items.push({ label: x.t('d.month.vsPrev'), value: Math.round(((v - prev) / prev) * 100), prefix: v >= prev ? '+' : '', suffix: ' %' });
  const near: Row[] = [i - 1, i + 1].filter((k) => k >= 0 && k < m.length).map((k) => ({ label: named ? monthLong(x.locale, months[k] as string) : `#${k + 1}`, value: x.n(m[k] as number) }));
  return { key: keyOf('pm', arg), kicker: p.name, title, icon: 'bolt', blocks: [metrics(...items), list(near, x.t('d.pm.near'))] };
}

// ───────────────────────────── personas ─────────────────────────────

export function personView(x: Ctx, login: string): DetailView | null {
  const net = x.s['collab.network'] ?? []; const i = net.findIndex((n) => n.login === login);
  if (i < 0) return null;
  const n = net[i] as (typeof net)[number]; const total = net.reduce((t, v) => t + v.count, 0); const max = Math.max(...net.map((v) => v.count), 1);
  return {
    key: keyOf('person', login), kicker: x.t('d.kicker.person'), title: login, icon: 'spark',
    blocks: [
      metrics({ label: x.t('d.person.shared'), value: n.count }, { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.person.ofPeople', { n: net.length }) }),
      ring(n.count / Math.max(1, total), `${x.d(pctOf(n.count, total))} %`, x.t('d.person.ofAll')),
      ranking(net.slice(0, 8).map((v, k) => ({ label: v.login, value: x.n(v.count), share: v.count / max, current: v.login === login, lead: String(k + 1) })), x.t('d.person.all')),
    ],
  };
}

/** Más allá de las revisiones: pull requests, tasa de fusión e incidencias (lo que la pantalla no muestra). */
export function reviewsView(x: Ctx): DetailView | null {
  const { s } = x; const g = s['collab.reviewsGiven']; const r = s['collab.reviewsReceived'];
  if (g === null || r === null || g + r <= 0) return null;
  const opened = s['collab.prsOpened']; const merged = s['collab.prsMerged'];
  const io = s['collab.issuesOpened']; const ic = s['collab.issuesClosed'];
  const items: Metric[] = [
    ...(opened !== null ? [{ label: x.t('d.reviews.opened'), value: opened }] : []),
    ...(merged !== null ? [{ label: x.t('d.reviews.merged'), value: merged }] : []),
    ...(opened ? [{ label: x.t('d.reviews.perPr'), value: round1(g / opened), decimals: 1, note: x.t('d.reviews.perPrNote') }] : []),
    ...(io !== null ? [{ label: x.t('d.reviews.issuesOpened'), value: io }] : []),
    ...(ic !== null ? [{ label: x.t('d.reviews.issuesClosed'), value: ic }] : []),
  ];
  const blocks: DetailView['blocks'] = [
    ...(items.length ? [metrics(...items.slice(0, 4))] : []),
    ...(opened && merged !== null ? [ring(merged / opened, `${Math.round((merged / opened) * 100)} %`, x.t('d.reviews.mergeRate'))] : []),
    ring(g / Math.max(1, g + r), `${Math.round((g / Math.max(1, g + r)) * 100)} %`, x.t('d.reviews.givenShare')),
  ];
  return { key: 'reviews', kicker: x.t('s.reviews.k'), title: x.t('d.reviews.title'), icon: 'check', blocks };
}

const hoursText = (x: Ctx, h: number): string => (h >= 48 ? `${x.d(round1(h / 24))} ${x.t('d.pipes.days')}` : `${x.d(h)} h`);

/** La entrega continua mes a mes: éxito y fallos, repositorios que más fallan y el tiempo que se tarda en volver a verde. */
export function pipesView(x: Ctx): DetailView | null {
  const { s } = x; const monthly = s['delivery.monthly']; const p = s['delivery.pipelines'];
  if (!p || !monthly?.length) return null;
  const by = new Map(monthly.map((m) => [m.month, m]));
  const months = periodMonths(x.b).filter((k) => by.has(k));
  const pts: Point[] = (months.length ? months : monthly.map((m) => m.month)).map((k) => {
    const m = by.get(k) as { ok: number; failed: number }; const tot = m.ok + m.failed;
    return { label: monthName(x.locale, k).slice(0, 3), value: tot, fail: m.failed, text: `${monthLong(x.locale, k)} · ${x.t('d.pipes.month', { n: tot, v: x.d(pctOf(m.ok, tot)) })}` };
  });
  const failed = monthly.reduce((t, m) => t + m.failed, 0); const rec = s['delivery.recovery']; const repos = s['delivery.repos'] ?? [];
  const rmax = Math.max(1, ...repos.map((r) => r.failed)); const dur = s['delivery.avgDurationSec'];
  const blocks: DetailView['blocks'] = [
    metrics({ label: x.t('d.pipes.failed'), value: failed }, ...(rec ? [{ label: x.t('d.pipes.median'), value: rec.medianHours, decimals: 1, suffix: ' h', note: x.t('d.pipes.toGreen') }] : []), ...(dur ? [{ label: x.t('d.pipes.duration'), value: round1(dur / 60), decimals: 1, suffix: ' min', note: x.t('d.pipes.perRun') }] : [])),
    series(pts, x.t('d.pipes.byMonth'), 'bars', { rest: x.t('d.pipes.green'), part: x.t('d.pipes.notGreen') }),
    ...(repos.length ? [ranking(repos.map((r, k) => ({ label: r.name, value: x.t('d.pipes.fails', { n: r.failed }), sub: x.t('d.pipes.ofRuns', { n: r.runs, v: x.d(pctOf(r.failed, r.runs)) }), share: r.failed / rmax, lead: String(k + 1) })), x.t('d.pipes.byRepo'))] : []),
    ...(rec ? [list([
      { label: x.t('d.pipes.fastest'), value: hoursText(x, rec.fastestHours) },
      { label: x.t('d.pipes.median'), value: hoursText(x, rec.medianHours) },
      { label: x.t('d.pipes.average'), value: hoursText(x, rec.avgHours) },
      { label: x.t('d.pipes.slowest'), value: hoursText(x, rec.slowestHours) },
    ], x.t('d.pipes.recovery', { n: rec.count }))] : []),
  ];
  return { key: 'pipes', kicker: x.t('s.pipes.k'), title: x.t('d.pipes.title'), icon: 'check', blocks };
}

export function growthView(x: Ctx, id: string): DetailView | null {
  const g = x.s.growth;
  if (!g) return null;
  const spec: Record<string, { name: string; a: number | null; b: number | null }> = {
    commits: { name: x.t('s.growth.commits'), a: g.first.commits, b: g.second.commits },
    review: { name: x.t('s.growth.review'), a: g.first.avgFirstReviewHours, b: g.second.avgFirstReviewHours },
    langs: { name: x.t('s.growth.langs'), a: g.first.langCount, b: g.second.langCount },
  };
  const sp = spec[id];
  if (!sp || sp.a === null || sp.b === null) return null;
  const s = x.s; const blocks: DetailView['blocks'] = [];
  if (id === 'commits') {
    const months = periodMonths(x.b); const by = new Map(s['volume.monthly'].map((m) => [m.month, m.commits]));
    const half = Math.ceil(months.length / 2);
    const pts: Point[] = months.map((k, i) => ({ label: monthName(x.locale, k).slice(0, 3), value: by.get(k) ?? 0, text: `${monthLong(x.locale, k)} · ${commitsWord(x, by.get(k) ?? 0)}`, to: (by.get(k) ?? 0) > 0 ? keyOf('month', k) : undefined, current: i >= half }));
    const best = (from: number, to: number) => { let bi = from; for (let i = from; i < to; i++) if ((by.get(months[i] as string) ?? 0) > (by.get(months[bi] as string) ?? 0)) bi = i; return bi; };
    const b1 = best(0, half); const b2 = best(half, months.length);
    blocks.push(metrics({ label: x.t('d.growth.best1'), value: by.get(months[b1] as string) ?? 0, note: monthLong(x.locale, months[b1] as string) }, ...(b2 < months.length ? [{ label: x.t('d.growth.best2'), value: by.get(months[b2] as string) ?? 0, note: monthLong(x.locale, months[b2] as string) }] : [])), series(pts, x.t('d.growth.monthly')), text(x.t('d.growth.halves')));
  } else if (id === 'review') {
    const avg = s['collab.avgFirstReviewHours'];
    blocks.push(metrics(...(avg !== null ? [{ label: x.t('d.growth.periodAvg'), value: avg, decimals: 1, suffix: ' h' }] : []), ...(s['collab.prsMerged'] !== null ? [{ label: x.t('d.reviews.merged'), value: s['collab.prsMerged'] as number }] : [])), text(x.t('d.growth.lowerBetter')));
  } else {
    const langs = s['code.languages'].filter((l) => l.pct >= 3); const max = Math.max(1, ...langs.map((l) => l.lines));
    blocks.push(metrics({ label: x.t('d.growth.inPeriod'), value: s['code.langCount'] }), ranking(langs.map((l, k) => ({ label: l.name, value: `${x.d(l.pct)} %`, share: l.lines / max, to: keyOf('lang', l.name), lead: String(k + 1) })), x.t('d.lang.all')), text(x.t('d.growth.langsHow')));
  }
  return { key: keyOf('growth', id), kicker: x.t('s.growth.k'), title: sp.name, icon: 'star', blocks };
}

// ───────────────────────────── arquetipo y rasgos ─────────────────────────────

/** Valor con el que cada rasgo llega a 100. */
const TRAIT_FULL: Record<string, number> = { consistency: 260, collaboration: 8, nocturnal: 50, scale: 250 };
export const traitValues = (s: Stats): [string, number, number][] => [
  ['consistency', Math.min(100, Math.round((s['volume.activeDays'] / 260) * 100)), s['volume.activeDays']],
  ['collaboration', Math.min(100, Math.round(((s['collab.network']?.length ?? 0) / 8) * 100)), s['collab.network']?.length ?? 0],
  ['nocturnal', Math.min(100, Math.round((s['rhythm.nightPct'] / 50) * 100)), s['rhythm.nightPct']],
  ['scale', Math.min(100, Math.round((s['code.avgLines'] / 250) * 100)), s['code.avgLines']],
];

export function traitView(x: Ctx, id: string): DetailView | null {
  const all = traitValues(x.s); const cur = all.find((v) => v[0] === id);
  if (!cur) return null;
  const full = TRAIT_FULL[id] as number;
  const decimals = id === 'nocturnal' || id === 'scale' ? 1 : 0; const suffix = id === 'nocturnal' ? ' %' : '';
  return {
    key: keyOf('trait', id), kicker: x.t('s.archetype.k'), title: x.t('trait.' + id), icon: 'spark',
    blocks: [
      metrics({ label: x.t('d.trait.raw.' + id), value: cur[2], decimals, suffix }, ...(cur[2] === full ? [] : [{ label: x.t('d.trait.full'), value: full, suffix }])),
      text(x.t('d.trait.how.' + id)),
    ],
  };
}

// ───────────────────────────── insignias ─────────────────────────────

const METRIC_KEY = (id: MetricId) => `d.metric.${id}`;
function partRows(x: Ctx, parts: CondPart[]): Part[] {
  const sign: Record<string, string> = { gte: '≥', gt: '>', lte: '≤', lt: '<', eq: '=' };
  return parts.map((p) => ({ label: x.t(METRIC_KEY(p.id)) === METRIC_KEY(p.id) ? p.id : x.t(METRIC_KEY(p.id)), value: x.d(p.value), target: `${sign[p.op]} ${x.n(p.target)}`, met: p.met }));
}

const ruleOf = (id: string): BadgeRule | undefined => DEFAULT_PACK.badges.find((b) => b.id === id);

export function badgeView(x: Ctx, id: string): DetailView | null {
  const earned = x.b.profile.badges.find((e) => e.id === id); const rule = ruleOf(id);
  const known = !!earned || x.b.profile.near.includes(id) || !!rule;
  if (!known) return null;
  const name = label(x, 'badge.' + id, id); const desc = label(x, 'badge.' + id + '.rule', id, 'description');
  const rarity = earned?.rarity ?? (rule && rule.rarity !== 'auto' ? rule.rarity : 1);
  const pr = rule ? condProgress(rule.when, x.s) : null;
  const blocks: DetailView['blocks'] = [];
  if (desc && desc !== id) blocks.push(text(desc));
  blocks.push(chips([{ label: x.t('rarity.' + rarity), on: false }, ...(rule?.secret ? [{ label: x.t('d.badge.secret') }] : []), ...(rule?.team ? [{ label: x.t('d.badge.team') }] : [])]));
  if (pr && pr.parts.length) blocks.push(progress(earned ? 1 : pr.ratio, earned ? x.t('d.badge.done') : x.t('d.badge.pct', { n: Math.round(pr.ratio * 100) }), partRows(x, pr.parts), x.t('d.badge.progress')));
  else if (pr && !earned && !pr.known) blocks.push(text(x.t('d.badge.calendar')));
  // Otras insignias al alcance: las que calcula el núcleo (`profile.near`), sin repetir la que se está viendo.
  const prog = x.b.profile.nearProgress ?? {};
  const near = (x.b.profile.near ?? []).filter((n) => n !== id && prog[n] !== undefined);
  if (near.length) blocks.push(ranking(near.map((n) => ({ label: label(x, 'badge.' + n, n), value: `${Math.round((prog[n] as number) * 100)} %`, share: prog[n] as number })), x.t('d.badge.near')));
  const mine = x.b.profile.badges.filter((e) => e.id !== id);
  if (mine.length) blocks.push(chips(mine.map((e) => ({ label: label(x, 'badge.' + e.id, e.id) })), x.t('d.badge.others')));
  return { key: keyOf('badge', id), kicker: x.t('d.kicker.badge'), title: name, subtitle: x.t(earned ? 'd.badge.earned' : 'd.badge.locked'), icon: earned?.icon ?? rule?.icon ?? 'key', blocks };
}

// ───────────────────────────── despachador ─────────────────────────────

/** Resuelve una clave (`day:2025-03-04`, `badge:fire-streak`…) en su vista, o null si ese dato no existe. */
export function viewFor(x: Ctx, key: string): DetailView | null {
  const { kind, arg } = parseKey(key);
  switch (kind) {
    case 'day': return dayView(x, arg);
    case 'month': return monthView(x, arg);
    case 'hour': return hourView(x, arg);
    case 'lang': return langView(x, arg);
    case 'langs': return otherLangsView(x);
    case 'repo': return repoView(x, arg);
    case 'commit': return commitView(x);
    case 'lines': return linesView(x);
    case 'commits': return commitsView(x);
    case 'reach': return reachView(x);
    case 'streak': return streakView(x);
    case 'word': return wordView(x, arg);
    case 'impact': return impactView(x);
    case 'plugin': return pluginView(x);
    case 'pm': return pluginMonthView(x, arg);
    case 'person': return personView(x, arg);
    case 'reviews': return reviewsView(x);
    case 'pipes': return pipesView(x);
    case 'growth': return growthView(x, arg);
    case 'trait': return traitView(x, arg);
    case 'badge': return badgeView(x, arg);
    default: return null;
  }
}
