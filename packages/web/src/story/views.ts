import { DEFAULT_PACK, METRICS, evalCond, type BadgeRule, type Cond, type MetricId, type Stats } from '@git-wrapped/core';
import { addDays, dayLabel, dayLong, label, monthLong, monthName, periodMonths, weekdayOf, weekdayShort, type Ctx } from './ctx';
import { chips, keyOf, list, metrics, parseKey, progress, ranking, ring, series, text, type DetailView, type Metric, type Part, type Point, type Row } from './model';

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
    return { label: weekdayShort(x.locale, d).slice(0, 2), value: v, text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`, to: v > 0 && d !== iso ? keyOf('day', d) : undefined, current: d === iso };
  });
  const tags = [
    ...(s['calendar.busiest']?.date === iso ? [{ label: x.t('d.day.busiest'), on: true }] : []),
    ...(s['streak.start'] && s['streak.end'] && iso >= s['streak.start'] && iso <= s['streak.end'] ? [{ label: x.t('d.day.streak', { n: s['streak.longest'] }), to: 'streak' }] : []),
    ...(wd >= 5 ? [{ label: x.t('d.day.weekend') }] : []),
    ...(c > avg * 1.5 ? [{ label: x.t('d.day.above') }] : []),
  ];
  const ym = iso.slice(0, 7); const monthTotal = sameMonthDays(s, ym).reduce((t, [, v]) => t + v, 0);
  return {
    key: keyOf('day', iso), kicker: x.t('d.kicker.day'), title: dayLong(x.locale, iso), subtitle: commitsWord(x, c), icon: 'cal',
    blocks: [
      metrics({ label: x.t('u.commitsWord'), value: c }, { label: x.t('d.day.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' }, { label: x.t('d.day.rank'), value: rank, prefix: '#', note: x.t('d.day.ofDays', { n: all.length }) }),
      ring(c / max, `${Math.round((c / max) * 100)} %`, x.t('d.day.vsBest')),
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
    key: keyOf('month', ym), kicker: x.t('d.kicker.month'), title: monthLong(x.locale, ym), subtitle: commitsWord(x, c), icon: 'cal',
    blocks: [
      metrics(...items),
      ...(c === mx ? [chips([{ label: x.t('d.month.best'), on: true }])] : []),
      series(daily, x.t('d.month.daily')),
      ranking(top.map(([d, v], i) => ({ label: dayLabel(x.locale, d), value: commitsWord(x, v), share: v / (top[0]?.[1] ?? 1), to: keyOf('day', d), lead: String(i + 1) })), x.t('d.month.top')),
      chips(months.map((k) => ({ label: monthName(x.locale, k), to: (by.get(k) ?? 0) > 0 ? keyOf('month', k) : undefined, on: k === ym })), x.t('d.month.others')),
    ],
  };
}

const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
export function hourView(x: Ctx, arg: string): DetailView | null {
  const { s } = x; const h = Number(arg); const hours = s['rhythm.hours'];
  if (!Number.isInteger(h) || h < 0 || h > 23 || !((hours[h] ?? 0) > 0)) return null;
  const c = hours[h] as number; const total = hours.reduce((t, v) => t + v, 0); const max = Math.max(...hours);
  const part = h >= 21 || h < 5 ? 'night' : h < 8 ? 'dawn' : h < 13 ? 'morning' : h < 21 ? 'afternoon' : 'night';
  const points: Point[] = hours.map((v, i) => ({ label: String(i).padStart(2, '0'), value: v, text: `${hh(i)} · ${commitsWord(x, v)}`, to: v > 0 && i !== h ? keyOf('hour', String(i)) : undefined, current: i === h }));
  return {
    key: keyOf('hour', arg), kicker: x.t('d.kicker.hour'), title: `${hh(h)} – ${hh((h + 1) % 24)}`, subtitle: commitsWord(x, c), icon: 'sun',
    blocks: [
      metrics({ label: x.t('u.commitsWord'), value: c }, { label: x.t('d.hour.share'), value: pctOf(c, total), decimals: 1, suffix: ' %' }, { label: x.t('d.day.rank'), value: rankOf(c, hours), prefix: '#', note: x.t('d.hour.ofHours', { n: hours.filter((v) => v > 0).length }) }),
      ring(c / max, `${Math.round((c / max) * 100)} %`, x.t('d.hour.vsPeak')),
      chips([{ label: x.t('d.hour.' + part), on: true }, ...(s['rhythm.peakHour'] === h ? [{ label: x.t('s.clock.peak'), on: true }] : [])]),
      series(points, x.t('d.hour.all')),
    ],
  };
}

// ───────────────────────────── código ─────────────────────────────

export function langView(x: Ctx, name: string): DetailView | null {
  const langs = x.s['code.languages']; const i = langs.findIndex((l) => l.name === name);
  if (i < 0) return null;
  const l = langs[i] as (typeof langs)[number]; const max = Math.max(...langs.map((v) => v.lines), 1);
  return {
    key: keyOf('lang', name), kicker: x.t('d.kicker.lang'), title: l.name, subtitle: `${x.d(l.pct)} %`, icon: 'triple',
    blocks: [
      metrics({ label: x.t('d.lang.lines'), value: l.lines }, { label: x.t('d.lang.share'), value: l.pct, decimals: 1, suffix: ' %' }, { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.lang.ofLangs', { n: langs.length }) }),
      ring(l.pct / 100, `${x.d(l.pct)} %`, x.t('d.lang.ofCode')),
      ranking(langs.slice(0, 8).map((v, k) => ({ label: v.name, value: `${x.d(v.pct)} %`, sub: x.t('d.lang.linesN', { n: x.n(v.lines) }), share: v.lines / max, to: keyOf('lang', v.name), current: v.name === name, lead: String(k + 1) })), x.t('d.lang.all')),
      ...(x.s['code.languagesEstimated'] ? [text(x.t('s.languages.estimated'))] : []),
    ],
  };
}

export function otherLangsView(x: Ctx): DetailView | null {
  const rest = x.s['code.languages'].slice(5);
  if (!rest.length) return null;
  const max = Math.max(...rest.map((v) => v.lines), 1); const sum = rest.reduce((t, v) => t + v.lines, 0); const pct = round1(rest.reduce((t, v) => t + v.pct, 0));
  return {
    key: 'langs:other', kicker: x.t('d.kicker.lang'), title: x.t('s.languages.other'), subtitle: `${x.d(pct)} %`, icon: 'triple',
    blocks: [
      metrics({ label: x.t('d.lang.lines'), value: sum }, { label: x.t('d.lang.share'), value: pct, decimals: 1, suffix: ' %' }, { label: x.t('d.other.count'), value: rest.length }),
      ranking(rest.slice(0, 10).map((v, k) => ({ label: v.name, value: `${x.d(v.pct)} %`, sub: x.t('d.lang.linesN', { n: x.n(v.lines) }), share: v.lines / max, to: keyOf('lang', v.name), lead: String(k + 6) }))),
    ],
  };
}

export function repoView(x: Ctx, name: string): DetailView | null {
  const repos = x.s['code.repos']; const i = repos.findIndex((r) => r.name === name);
  if (i < 0) return null;
  const r = repos[i] as (typeof repos)[number]; const total = x.s['volume.commits']; const max = Math.max(...repos.map((v) => v.commits), 1);
  const big = x.s['code.biggest'];
  const rows: Row[] = [];
  if (big && big.repo === name) rows.push({ label: big.message, sub: `${dayLabel(x.locale, big.date)} · +${x.n(big.additions)} −${x.n(big.deletions)}`, to: 'commit:biggest' });
  return {
    key: keyOf('repo', name), kicker: x.t('d.kicker.repo'), title: r.name, subtitle: commitsWord(x, r.commits), icon: 'tag',
    blocks: [
      metrics({ label: x.t('u.commitsWord'), value: r.commits }, { label: x.t('d.repo.added'), value: r.additions, prefix: '+' }, { label: x.t('d.repo.avg'), value: r.commits ? Math.round(r.additions / r.commits) : 0, note: x.t('d.repo.perCommit') }),
      ring(r.commits / Math.max(1, total), `${x.d(pctOf(r.commits, total))} %`, x.t('d.repo.ofCommits')),
      ranking(repos.slice(0, 8).map((v, k) => ({ label: v.name, value: x.n(v.commits), share: v.commits / max, to: keyOf('repo', v.name), current: v.name === name, lead: String(k + 1) })), x.t('d.repo.all')),
      ...(rows.length ? [list(rows, x.t('d.repo.biggest'))] : []),
    ],
  };
}

export function commitView(x: Ctx): DetailView | null {
  const g = x.s['code.biggest'];
  if (!g) return null;
  const rows: Row[] = [{ label: g.repo, sub: x.t('d.kicker.repo'), to: x.s['code.repos'].some((r) => r.name === g.repo) ? keyOf('repo', g.repo) : undefined }];
  if ((x.s['calendar.days'][g.date.slice(0, 10)] ?? 0) > 0) rows.push({ label: dayLong(x.locale, g.date.slice(0, 10)), sub: x.t('d.kicker.day'), to: keyOf('day', g.date.slice(0, 10)) });
  return {
    key: 'commit:biggest', kicker: x.t('d.kicker.commit'), title: g.message, subtitle: `${g.sha.slice(0, 8)} · ${dayLabel(x.locale, g.date)}`, icon: 'bolt',
    blocks: [
      metrics({ label: x.t('s.lines.added'), value: g.additions, prefix: '+' }, { label: x.t('s.lines.deleted'), value: g.deletions, prefix: '−' }, { label: x.t('u.filesTouched'), value: g.files }),
      ring(g.additions / Math.max(1, g.additions + g.deletions), `${Math.round((g.additions / Math.max(1, g.additions + g.deletions)) * 100)} %`, x.t('d.commit.added')),
      list(rows, x.t('d.commit.where')),
    ],
  };
}

export function linesView(x: Ctx): DetailView | null {
  const { s } = x; const a = s['volume.additions']; const d = s['volume.deletions'];
  if (a + d <= 0) return null;
  const repos = [...s['code.repos']].sort((p, q) => q.additions - p.additions).slice(0, 6); const max = Math.max(1, ...repos.map((r) => r.additions));
  return {
    key: 'lines', kicker: x.t('slide.lines'), title: x.t('s.lines.say'), subtitle: `${s['volume.net'] >= 0 ? '+' : '−'}${x.n(Math.abs(s['volume.net']))}`, icon: 'eraser',
    blocks: [
      metrics({ label: x.t('s.lines.added'), value: a, prefix: '+' }, { label: x.t('s.lines.deleted'), value: d, prefix: '−' }, { label: x.t('d.lines.avg'), value: s['code.avgLines'], note: x.t('d.repo.perCommit') }),
      ring(d / Math.max(1, a), `${Math.round((d / Math.max(1, a)) * 100)} %`, x.t('d.lines.ratio')),
      ranking(repos.map((r, k) => ({ label: r.name, value: `+${x.n(r.additions)}`, share: r.additions / max, to: keyOf('repo', r.name), lead: String(k + 1) })), x.t('d.lines.byRepo')),
    ],
  };
}

// ───────────────────────────── ritmo ─────────────────────────────

export function streakView(x: Ctx): DetailView | null {
  const { s } = x; const a = s['streak.start']; const b = s['streak.end'];
  if (!a || !b || s['streak.longest'] < 2) return null;
  const pts: Point[] = [];
  for (let d = a; d <= b && pts.length < 62; d = addDays(d, 1)) { const v = s['calendar.days'][d] ?? 0; pts.push({ label: String(Number(d.slice(8))), value: v, text: `${dayLabel(x.locale, d)} · ${commitsWord(x, v)}`, to: v > 0 ? keyOf('day', d) : undefined }); }
  const sum = pts.reduce((t, p) => t + p.value, 0);
  return {
    key: 'streak', kicker: x.t('s.streak.k'), title: `${s['streak.longest']} ${x.t('s.streak.days')}`, subtitle: `${dayLabel(x.locale, a)} – ${dayLabel(x.locale, b)}`, icon: 'flame',
    blocks: [
      metrics({ label: x.t('s.streak.days'), value: s['streak.longest'] }, { label: x.t('u.commitsWord'), value: sum }, { label: x.t('d.streak.avg'), value: round1(sum / Math.max(1, pts.length)), decimals: 1, note: x.t('d.streak.perDay') }),
      series(pts, x.t('d.streak.days')),
    ],
  };
}

export function wordView(x: Ctx, word: string): DetailView | null {
  const w = x.s['text.words']; const i = w.findIndex((v) => v.word === word);
  if (i < 0) return null;
  const total = w.reduce((t, v) => t + v.count, 0); const max = Math.max(...w.map((v) => v.count), 1);
  return {
    key: keyOf('word', word), kicker: x.t('d.kicker.word'), title: word, subtitle: x.t('s.words.times', { n: (w[i] as (typeof w)[number]).count }), icon: 'book',
    blocks: [
      metrics({ label: x.t('d.word.times'), value: (w[i] as (typeof w)[number]).count }, { label: x.t('d.word.share'), value: pctOf((w[i] as (typeof w)[number]).count, total), decimals: 1, suffix: ' %' }, { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.word.ofWords', { n: w.length }) }),
      ranking(w.slice(0, 8).map((v, k) => ({ label: v.word, value: x.n(v.count), share: v.count / max, to: keyOf('word', v.word), current: v.word === word, lead: String(k + 1) })), x.t('d.word.all')),
    ],
  };
}

// ───────────────────────────── impacto ─────────────────────────────

export function impactView(x: Ctx): DetailView | null {
  const im = x.s.impact;
  if (!im) return null;
  const items: Metric[] = [
    { label: x.t('d.impact.accounts'), value: im.accounts },
    ...(im.teachers !== undefined ? [{ label: x.t('s.people.teachers'), value: im.teachers }] : []),
    ...(im.students !== undefined ? [{ label: x.t('s.people.students'), value: im.students }] : []),
    ...(im.sites ? [{ label: x.t('d.impact.sites'), value: im.sites }] : []),
    ...(im.countries ? [{ label: x.t('d.impact.countries'), value: im.countries }] : []),
    ...(im.courses ? [{ label: x.t('d.impact.courses'), value: im.courses }] : []),
    ...(im.actions ? [{ label: x.t('d.impact.actions'), value: im.actions }] : []),
    ...(im.hoursCovered ? [{ label: x.t('d.impact.hours'), value: im.hoursCovered }] : []),
  ];
  return {
    key: 'impact', kicker: x.t('act.3'), title: x.t('s.people.say'), subtitle: `${x.n(im.accounts)} ${x.t('s.people.unit')}`, icon: 'globe',
    blocks: [
      metrics(...items),
      ...(im.teachers && im.accounts ? [ring(im.teachers / im.accounts, `${x.d(pctOf(im.teachers, im.accounts))} %`, x.t('d.impact.teachersShare'))] : []),
      ...(im.topPlugin ? [list([{ label: im.topPlugin.name, value: x.n(im.topPlugin.accounts), to: 'plugin' }], x.t('slide.plugin'))] : []),
    ],
  };
}

export function pluginView(x: Ctx): DetailView | null {
  const p = x.s.impact?.topPlugin;
  if (!p) return null;
  const m = p.monthly; const months = periodMonths(x.b); const named = m.length === months.length;
  const pts: Point[] = m.map((v, i) => { const lab = named ? monthName(x.locale, months[i] as string) : String(i + 1); return { label: lab.slice(0, 3), value: v, text: `${named ? monthLong(x.locale, months[i] as string) : lab} · ${x.n(v)}`, to: keyOf('pm', String(i)) }; });
  const first = m[0] ?? 0; const last = m[m.length - 1] ?? 0;
  return {
    key: 'plugin', kicker: x.t('s.plugin.k'), title: p.name, subtitle: `${x.n(p.accounts)} ${x.t('s.plugin.say')}`, icon: 'bolt',
    blocks: [
      metrics({ label: x.t('d.impact.accounts'), value: p.accounts }, ...(m.length > 1 && first > 0 ? [{ label: x.t('d.plugin.growth'), value: Math.round(((last - first) / first) * 100), prefix: last >= first ? '+' : '', suffix: ' %' }] : [])),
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
  const near: Row[] = [i - 1, i + 1].filter((k) => k >= 0 && k < m.length).map((k) => ({ label: named ? monthLong(x.locale, months[k] as string) : `#${k + 1}`, value: x.n(m[k] as number), to: keyOf('pm', String(k)) }));
  return { key: keyOf('pm', arg), kicker: p.name, title, subtitle: `${x.n(v)} ${x.t('d.impact.accounts').toLowerCase()}`, icon: 'bolt', blocks: [metrics(...items), list(near, x.t('d.pm.near')), list([{ label: p.name, to: 'plugin' }], x.t('d.pm.back'))] };
}

// ───────────────────────────── personas ─────────────────────────────

export function personView(x: Ctx, login: string): DetailView | null {
  const net = x.s['collab.network'] ?? []; const i = net.findIndex((n) => n.login === login);
  if (i < 0) return null;
  const n = net[i] as (typeof net)[number]; const total = net.reduce((t, v) => t + v.count, 0); const max = Math.max(...net.map((v) => v.count), 1);
  return {
    key: keyOf('person', login), kicker: x.t('d.kicker.person'), title: login, subtitle: x.t('u.interactions', { n: n.count }), icon: 'spark',
    blocks: [
      metrics({ label: x.t('d.person.shared'), value: n.count }, { label: x.t('d.person.share'), value: pctOf(n.count, total), decimals: 1, suffix: ' %' }, { label: x.t('d.day.rank'), value: i + 1, prefix: '#', note: x.t('d.person.ofPeople', { n: net.length }) }),
      ring(n.count / Math.max(1, total), `${x.d(pctOf(n.count, total))} %`, x.t('d.person.ofAll')),
      ranking(net.slice(0, 8).map((v, k) => ({ label: v.login, value: x.n(v.count), share: v.count / max, to: keyOf('person', v.login), current: v.login === login, lead: String(k + 1) })), x.t('d.person.all')),
    ],
  };
}

export function reviewsView(x: Ctx): DetailView | null {
  const { s } = x; const g = s['collab.reviewsGiven']; const r = s['collab.reviewsReceived'];
  if (g === null || r === null || g + r <= 0) return null;
  const items: Metric[] = [{ label: x.t('s.reviews.given'), value: g }, { label: x.t('s.reviews.received'), value: r }];
  if (s['collab.avgFirstReviewHours'] !== null) items.push({ label: x.t('s.reviews.first'), value: s['collab.avgFirstReviewHours'] as number, decimals: 1, suffix: ' h' });
  if (s['collab.prsOpened'] !== null) items.push({ label: x.t('d.reviews.opened'), value: s['collab.prsOpened'] as number });
  if (s['collab.prsMerged'] !== null) items.push({ label: x.t('d.reviews.merged'), value: s['collab.prsMerged'] as number });
  return { key: 'reviews', kicker: x.t('s.reviews.k'), title: x.t(g >= r ? 's.reviews.more1' : 's.reviews.less1') + ' ' + x.t(g >= r ? 's.reviews.more2' : 's.reviews.less2'), subtitle: `${x.n(g)} / ${x.n(r)}`, icon: 'check', blocks: [metrics(...items), ring(g / Math.max(1, g + r), `${Math.round((g / Math.max(1, g + r)) * 100)} %`, x.t('d.reviews.givenShare'))] };
}

export function pipesView(x: Ctx): DetailView | null {
  const { s } = x; const p = s['delivery.pipelines']; const ok = s['delivery.successPct'];
  if (!p || ok === null) return null;
  const items: Metric[] = [{ label: x.t('d.pipes.green'), value: ok, decimals: 1, suffix: ' %' }, { label: x.t('d.pipes.total'), value: p }, { label: x.t('d.pipes.notGreen'), value: Math.round(p * (1 - ok / 100)) }];
  if (s['delivery.fixed']) items.push({ label: x.t('d.pipes.fixed'), value: s['delivery.fixed'] as number });
  return { key: 'pipes', kicker: x.t('s.pipes.k'), title: `${x.d(ok)} % ${x.t('s.pipes.say')}`, subtitle: x.t('s.pipes.total', { n: p }), icon: 'check', blocks: [metrics(...items), ring(ok / 100, `${x.d(ok)} %`, x.t('d.pipes.green'))] };
}

export function growthView(x: Ctx, id: string): DetailView | null {
  const g = x.s.growth;
  if (!g) return null;
  const spec: Record<string, { name: string; a: number | null; b: number | null; unit: string; lower: boolean }> = {
    commits: { name: x.t('s.growth.commits'), a: g.first.commits, b: g.second.commits, unit: '', lower: false },
    review: { name: x.t('s.growth.review'), a: g.first.avgFirstReviewHours, b: g.second.avgFirstReviewHours, unit: ' h', lower: true },
    langs: { name: x.t('s.growth.langs'), a: g.first.langCount, b: g.second.langCount, unit: '', lower: false },
  };
  const sp = spec[id];
  if (!sp || sp.a === null || sp.b === null) return null;
  const delta = sp.a ? Math.round(((sp.b - sp.a) / sp.a) * 100) : 0; const better = sp.lower ? delta <= 0 : delta >= 0;
  const pts: Point[] = [{ label: x.t('s.growth.h1'), value: sp.a, text: `${x.t('s.growth.h1')} · ${x.d(sp.a)}${sp.unit}` }, { label: x.t('s.growth.h2'), value: sp.b, text: `${x.t('s.growth.h2')} · ${x.d(sp.b)}${sp.unit}`, current: true }];
  return {
    key: keyOf('growth', id), kicker: x.t('s.growth.k'), title: sp.name, subtitle: `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)} %`, icon: 'star',
    blocks: [
      metrics({ label: x.t('s.growth.h1'), value: sp.a, decimals: 1, suffix: sp.unit }, { label: x.t('s.growth.h2'), value: sp.b, decimals: 1, suffix: sp.unit }, { label: x.t('d.growth.change'), value: Math.abs(delta), prefix: delta > 0 ? '+' : delta < 0 ? '−' : '', suffix: ' %' }),
      chips([{ label: x.t(better ? 'd.growth.better' : 'd.growth.worse'), on: better }]),
      series(pts, sp.name),
      list(Object.entries(spec).filter(([k, v]) => k !== id && v.a !== null && v.b !== null).map(([k, v]) => ({ label: v.name, to: keyOf('growth', k) })), x.t('d.growth.others')),
    ],
  };
}

// ───────────────────────────── arquetipo y rasgos ─────────────────────────────

export const traitValues = (s: Stats): [string, number, number][] => [
  ['consistency', Math.min(100, Math.round((s['volume.activeDays'] / 260) * 100)), s['volume.activeDays']],
  ['collaboration', Math.min(100, Math.round(((s['collab.network']?.length ?? 0) / 8) * 100)), s['collab.network']?.length ?? 0],
  ['nocturnal', Math.min(100, Math.round((s['rhythm.nightPct'] / 50) * 100)), s['rhythm.nightPct']],
  ['scale', Math.min(100, Math.round((s['code.avgLines'] / 250) * 100)), s['code.avgLines']],
];

export function traitView(x: Ctx, id: string): DetailView | null {
  const all = traitValues(x.s); const cur = all.find((v) => v[0] === id);
  if (!cur) return null;
  return {
    key: keyOf('trait', id), kicker: x.t('s.archetype.k'), title: x.t('trait.' + id), subtitle: `${cur[1]} / 100`, icon: 'spark',
    blocks: [
      metrics({ label: x.t('d.trait.score'), value: cur[1], suffix: ' / 100' }, { label: x.t('d.trait.raw.' + id), value: cur[2], decimals: id === 'nocturnal' || id === 'scale' ? 1 : 0, suffix: id === 'nocturnal' ? ' %' : '' }),
      text(x.t('d.trait.how.' + id)),
      ranking(all.map(([k, v]) => ({ label: x.t('trait.' + k), value: String(v), share: v / 100, to: keyOf('trait', k), current: k === id })), x.t('d.trait.all')),
    ],
  };
}

// ───────────────────────────── insignias ─────────────────────────────

interface Ratio { ratio: number; parts: { id: MetricId; value: number; target: number; op: 'gte' | 'gt' | 'lte' | 'lt' | 'eq'; met: boolean }[]; known: boolean }

/** Avance hacia una condición (0..1). Mínimo en `all`, máximo en `any`. Las condiciones de calendario (trivia) no tienen avance. */
export function condProgress(c: Cond, s: Stats): Ratio {
  if ('all' in c) { const rs = c.all.map((k) => condProgress(k, s)); return { ratio: Math.min(...rs.map((r) => r.ratio)), parts: rs.flatMap((r) => r.parts), known: rs.every((r) => r.known) }; }
  if ('any' in c) { const rs = c.any.map((k) => condProgress(k, s)); return { ratio: Math.max(...rs.map((r) => r.ratio)), parts: rs.flatMap((r) => r.parts), known: rs.some((r) => r.known) }; }
  if ('trivia' in c) return { ratio: s.trivia[c.trivia] ? 1 : 0, parts: [], known: false };
  const v = METRICS[c.metric]?.get(s);
  if (v === null || v === undefined) return { ratio: 0, parts: [], known: false };
  const op = (['gte', 'gt', 'lte', 'lt', 'eq'] as const).find((k) => c[k] !== undefined) ?? 'gte';
  const target = c[op] as number; const met = evalCond(c, s) === true;
  const ratio = met ? 1 : op === 'gte' || op === 'gt' ? (target > 0 ? Math.max(0, v / target) : 0) : op === 'eq' ? 0 : v > 0 ? Math.max(0, target / v) : 0;
  return { ratio: Math.min(1, ratio), parts: [{ id: c.metric, value: v, target, op, met }], known: true };
}

const METRIC_KEY = (id: MetricId) => `d.metric.${id}`;
function partRows(x: Ctx, parts: Ratio['parts']): Part[] {
  const sign: Record<string, string> = { gte: '≥', gt: '>', lte: '≤', lt: '<', eq: '=' };
  return parts.map((p) => ({ label: x.t(METRIC_KEY(p.id)) === METRIC_KEY(p.id) ? p.id : x.t(METRIC_KEY(p.id)), value: x.d(p.value), target: `${sign[p.op]} ${x.n(p.target)}`, met: p.met }));
}

const ruleOf = (id: string): BadgeRule | undefined => DEFAULT_PACK.badges.find((b) => b.id === id);
const isEarned = (x: Ctx, id: string) => x.b.profile.badges.some((e) => e.id === id);

export function badgeView(x: Ctx, id: string): DetailView | null {
  const earned = x.b.profile.badges.find((e) => e.id === id); const rule = ruleOf(id);
  const known = !!earned || x.b.profile.near.includes(id) || !!rule;
  if (!known) return null;
  const name = label(x, 'badge.' + id, id); const desc = label(x, 'badge.' + id + '.rule', id, 'description');
  const rarity = earned?.rarity ?? (rule && rule.rarity !== 'auto' ? rule.rarity : 1);
  const pr = rule ? condProgress(rule.when, x.s) : null;
  const blocks: DetailView['blocks'] = [];
  if (desc && desc !== id) blocks.push(text(desc));
  blocks.push(chips([{ label: x.t('rarity.' + rarity), on: false }, { label: x.t(earned ? 'd.badge.earned' : 'd.badge.locked'), on: !!earned }, ...(rule?.secret ? [{ label: x.t('d.badge.secret') }] : []), ...(rule?.team ? [{ label: x.t('d.badge.team') }] : [])]));
  if (pr && pr.parts.length) blocks.push(progress(earned ? 1 : pr.ratio, earned ? x.t('d.badge.done') : x.t('d.badge.pct', { n: Math.round(pr.ratio * 100) }), partRows(x, pr.parts), x.t('d.badge.progress')));
  else if (pr && !earned && !pr.known) blocks.push(text(x.t('d.badge.calendar')));
  // Otras insignias al alcance: las que aún no tiene, de la colección de serie, ordenadas por avance.
  const team = !!x.s.impact;
  const near = DEFAULT_PACK.badges
    .filter((b) => b.id !== id && !isEarned(x, b.id) && !b.secret && (!b.team || team))
    .map((b) => ({ b, p: condProgress(b.when, x.s) })).filter((e) => e.p.known && e.p.parts.length)
    .sort((p, q) => q.p.ratio - p.p.ratio).slice(0, 3);
  if (near.length) blocks.push(ranking(near.map((e) => ({ label: label(x, 'badge.' + e.b.id, e.b.id), value: `${Math.round(e.p.ratio * 100)} %`, share: e.p.ratio, to: keyOf('badge', e.b.id) })), x.t('d.badge.near')));
  const mine = x.b.profile.badges.filter((e) => e.id !== id);
  if (mine.length) blocks.push(chips(mine.map((e) => ({ label: label(x, 'badge.' + e.id, e.id), to: keyOf('badge', e.id) })), x.t('d.badge.others')));
  return { key: keyOf('badge', id), kicker: x.t('d.kicker.badge'), title: name, subtitle: x.t('rarity.' + rarity), icon: earned?.icon ?? rule?.icon ?? 'key', blocks };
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
