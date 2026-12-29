import type { Stats } from '@git-wrapped/core';
import { streakDots } from './layout';
import { esc, icon, localTime, odo, rv } from './util';
import { addDays, dayLabel, label, monthName, periodMonths, type Ctx } from './ctx';
import { traitValues, viewFor } from './views';
import { LANG_COLORS } from './model';

export type { Ctx };
export interface SlideDef {
  id: string;
  act: number;
  c: [string, string, string, string];
  dur?: number;
  fx?: 'globe' | 'print' | 'crystal' | 'confetti';
  interactive?: boolean;
  html: (x: Ctx) => string;
}

/** Verbo de las indicaciones según el puntero: «toca» con el dedo, «haz clic» con ratón. */
export function tapVars(x: Pick<Ctx, 't' | 'touch'>): { Tap: string; tap: string } {
  return x.touch ? { Tap: x.t('ui.tapCap'), tap: x.t('ui.tap') } : { Tap: x.t('ui.clickCap'), tap: x.t('ui.click') };
}
const hl = (s: string) => `<span class="hl">${s}</span>`;
/** Atributo `data-d` si esa vista de detalle existe: sin dato no se ofrece la interacción. */
const dd = (x: Ctx, key: string): string => (viewFor(x, key) ? ` data-d="${esc(key)}"` : '');
/** Botón de «ver más» al final de una pantalla. */
const more = (x: Ctx, key: string, i: number, inline = false): string => (viewFor(x, key) ? `<button type="button" class="dtl${inline ? '' : ' fi'}" data-more style="--i:${i}" data-d="${esc(key)}"><span>${esc(x.t('d.more'))}</span></button>` : '');

function calendarHtml(x: Ctx): string {
  const { s, b, locale } = x;
  const days = s['calendar.days'];
  const max = Math.max(1, ...Object.values(days)); const bz = s['calendar.busiest'];
  let d = 0;
  return periodMonths(b).map((ym) => {
    const [y, m] = ym.split('-').map(Number) as [number, number];
    const first = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let cells = '<i class="q"></i>'.repeat(first);
    for (let k = 1; k <= n; k++) {
      const key = `${ym}-${String(k).padStart(2, '0')}`;
      const c = days[key] ?? 0;
      const l = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
      const cue = bz?.date === key ? ' cue' : '';
      cells += c > 0
        ? `<button type="button" class="c l${l}${cue}" style="--d:${d++}" data-d="day:${key}" aria-label="${esc(`${dayLabel(locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`
        : `<i style="--d:${d++}"></i>`;
    }
    const inMonth = Object.entries(days).filter(([k, v]) => k.startsWith(ym) && v > 0).reduce((t, [, v]) => t + v, 0);
    const head = inMonth > 0
      ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(`${monthName(locale, ym)} · ${x.t('u.commits', { n: inMonth })}`)}">${esc(monthName(locale, ym))}</button>`
      : `<small>${esc(monthName(locale, ym))}</small>`;
    return `<div class="mo">${head}<div>${cells}</div></div>`;
  }).join('');
}

function clockHtml(x: Ctx): string {
  const { s } = x; const h = s['rhythm.hours']; const max = Math.max(1, ...h); const peak = s['rhythm.peakHour'];
  let out = '';
  h.forEach((v, i) => {
    const st = `style="--i:${i};--h:${((v / max) * 25).toFixed(1)}cqw"`;
    out += v > 0
      ? `<button type="button" class="b${i === peak ? ' pk cue' : ''}" ${st} data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`)}"></button>`
      : `<i class="b" ${st}></i>`;
  });
  [['00', 50, 2], ['06', 98, 50], ['12', 50, 98], ['18', 2, 50]].forEach(([l, lx, ly]) => { out += `<span class="h" style="left:${lx}%;top:${ly}%">${l}</span>`; });
  return out + `<div class="mid"><div><small>${esc(x.t('s.clock.peak'))}</small>${peak}:00</div></div>`;
}

const chronoKind = (s: Stats): 'owl' | 'lark' | 'day' => (s['rhythm.nightPct'] >= 25 ? 'owl' : s['rhythm.dawnPct'] >= 18 ? 'lark' : 'day');

function waffle(x: Ctx): { cells: string; legend: string } {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
  const colors = [...LANG_COLORS.map((c) => `var(--${c})`), 'rgba(255,255,255,.35)'];
  let cells = ''; let i = 0; let acc = 0; const attrs = parts.map((p) => dd(x, p.key));
  parts.forEach((p, k) => {
    acc += p.pct;
    const upto = Math.round(acc);
    while (i < upto && i < 100) { cells += `<i data-lg="${k}" style="--c:${colors[k]};--i:${i}"${attrs[k] ? attrs[k] + ' aria-hidden="true"' : ''}></i>`; i++; }
  });
  while (i < 100) { cells += `<i style="--c:rgba(255,255,255,.2);--i:${i}"></i>`; i++; }
  return { cells, legend: parts.map((p, k) => { const a = attrs[k] as string; return a ? `<button type="button" class="lg" data-lg="${k}" style="--c:${colors[k]}"${a}><span class="ln">${esc(p.name)} · ${x.d(p.pct)}&#160;%</span></button>` : `<span data-lg="${k}" style="--c:${colors[k]}"><span class="ln">${esc(p.name)} · ${x.d(p.pct)}&#160;%</span></span>`; }).join('') };
}

function netHtml(x: Ctx): string {
  const nodes = (x.s['collab.network'] ?? []).slice(0, 6);
  const total = nodes.length || 1;
  let h = '';
  const pos = nodes.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / total; return [50 + 36 * Math.cos(a), 50 + 36 * Math.sin(a)] as const; });
  const max = Math.max(1, ...nodes.map((n) => n.count));
  nodes.forEach((n, i) => { const [px, py] = pos[i] as readonly [number, number]; h += `<line class="e" pathLength="1" x1="50" y1="50" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke-width="${(0.6 + (n.count / max) * 2).toFixed(2)}" style="--i:${i}"/>`; });
  nodes.forEach((n, i) => {
    const [px, py] = pos[i] as readonly [number, number];
    const ini = esc(n.login.replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || '?');
    h += `<g class="nd" style="--i:${i}" role="button" aria-label="${esc(`${n.login} · ${x.t('u.interactions', { n: n.count })}`)}"${dd(x, 'person:' + n.login)}><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="6.6"/><text x="${px.toFixed(1)}" y="${py.toFixed(1)}">${ini}</text></g>`;
  });
  h += `<circle class="pulse" cx="50" cy="50" r="9"/><circle class="me" cx="50" cy="50" r="9"/><text x="50" y="50">${esc(x.t('s.net.me'))}</text>`;
  return `<svg class="net" viewBox="0 0 100 100" role="img" aria-label="${esc(x.t('s.net.alt'))}">${h}</svg>`;
}

function sparkHtml(x: Ctx): string {
  const m = x.s.impact?.topPlugin?.monthly ?? []; if (!m.length) return '';
  const max = Math.max(1, ...m);
  const P = m.map((v, i) => [(i * 200) / Math.max(1, m.length - 1), 72 - (v / max) * 62] as const);
  const d = 'M' + P.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L');
  const last = P[P.length - 1] as readonly [number, number];
  const pts = P.map((p) => `<circle class="pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.7"/>`).join('');
  const hit = P.map((p, i) => `<circle class="hit" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="7" role="button" aria-label="${esc(`${viewFor(x, 'pm:' + i)?.title ?? i + 1} · ${x.n(m[i] as number)}`)}" data-d="pm:${i}"/>`).join('');
  return `<svg class="spark" viewBox="0 0 200 86" role="img" aria-label="${esc(x.t('s.plugin.alt'))}"><path class="ar" d="${d} L200,72 L0,72Z"/><path class="ln" pathLength="1" d="${d}"/><circle class="dt" cx="${last[0]}" cy="${last[1].toFixed(1)}" r="3"/>${pts}${hit}</svg>`;
}

function ecgHtml(): string {
  let d = 'M0,40';
  for (let x0 = 0; x0 + 60 <= 200; x0 += 62) d += ` L${x0 + 10},40 L${x0 + 14},34 L${x0 + 18},40 L${x0 + 30},40 L${x0 + 33},46 L${x0 + 38},6 L${x0 + 43},60 L${x0 + 47},40 L${x0 + 60},40`;
  d += ' L200,40';
  return `<svg class="ecg" viewBox="0 0 200 66" aria-hidden="true"><path class="base" d="${d}"/><path class="run" pathLength="1" d="${d}"/></svg>`;
}

/** Número de caracteres visibles de un fragmento de HTML (solo para medir; no se usa como saneamiento). */
const visibleLength = (html: string): number => { let n = 0; let inTag = false; for (const ch of html) { if (ch === '<') inTag = true; else if (ch === '>') inTag = false; else if (!inTag) n++; } return n; };
const tl = (txt: string, i: number, cls = '') => `<span class="tl ${cls}" style="--n:${visibleLength(txt)};--i:${i}">${txt}</span>`;

const traits = (s: Stats): [string, number][] => traitValues(s).map(([id, v]) => [id, v]);

/**
 * Cada pantalla se escribe en tres partes: `A` (texto de arriba), `V` (lo visual) y `B` (texto de abajo). En vertical (móvil)
 * las partes no existen (`display:contents`) y todo se apila en el orden de siempre; en horizontal (escritorio) `A` y `B` forman
 * la columna de texto y `V` ocupa la otra mitad del lienzo.
 */
const A = (h: string): string => `<div class="pane pa">${h}</div>`;
const V = (h: string): string => `<div class="pane pv">${h}</div>`;
const B = (h: string): string => (h ? `<div class="pane pb">${h}</div>` : '');

export const SLIDE_DEFS: SlideDef[] = [
  { id: 'open', act: 0, c: ['blue', 'white', 'lemon', 'pink'], html: (x) => A(`<p class="k fi">${esc(x.t('s.open.k', { name: x.name }))}</p><h4 class="mega">${rv(esc(x.t('s.open.l1')), 0)}${rv(esc(x.t('s.open.l2')), 1)}${rv(hl(esc(x.t('s.open.l3'))), 2)}</h4>`) + V(`<svg class="ring" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="rc" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0"/></defs><text textLength="500" lengthAdjust="spacing"><textPath href="#rc">${esc((x.name + ' · ' + x.b.period.label + ' · GIT WRAPPED · ').toUpperCase())}</textPath></text></svg><p class="ringc" aria-hidden="true">${esc(x.b.period.label)}</p>`) + B(`<p class="foot fi" data-more style="--i:6"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`) },
  { id: 'commits', act: 0, c: ['orange', 'ink', 'white', 'lemon'], dur: 7000, interactive: true, html: (x) => {
    const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits])); const vals = months.map((m) => by.get(m) ?? 0); const max = Math.max(1, ...vals);
    const bars = months.map((m, i) => {
      const v = vals[i] as number; const st = `style="--h:${Math.max(3, Math.round((v / max) * 100))}%;--i:${i}"`;
      return v > 0
        ? `<button type="button" class="${v === max ? 'pk cue' : ''}" ${st} data-d="month:${m}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}"></button>`
        : `<i ${st}></i>`;
    }).join('');
    return A(`<p class="k fi">${esc(x.t('s.commits.k'))}</p><p class="say">${rv(esc(x.t('s.commits.say')), 0)}</p><div class="huge" data-replay style="font-size:30cqw">${odo(x.s['volume.commits'], x.n)}</div><p class="unit">${rv(esc(x.t('u.commitsWord')), 1)}</p>`)
      + V(`<div class="mbars" data-rove>${bars}</div><div class="mlab">${months.map((m) => `<span>${esc(monthName(x.locale, m).slice(0, 1).toUpperCase())}</span>`).join('')}</div><div class="pillrow fi" style="--i:7">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span>${more(x, 'commits', 8, true)}</div>`);
  } },
  { id: 'lines', act: 0, c: ['violet', 'white', 'lemon', 'mint'], interactive: true, html: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const pct = a ? Math.min(100, Math.round((d / a) * 100)) : 0;
    return A(`<p class="k fi">${esc(x.t('s.lines.k'))}</p><p class="say">${rv(esc(x.t('s.lines.say')), 0)}</p>`)
      + V(`<div class="vs${Math.max(x.n(a).length, x.n(d).length) > 7 ? ' long' : ''}"><div><small>${esc(x.t('s.lines.added'))}</small><b data-count="${a}" data-pre="+">+${x.n(a)}</b><div class="vb"><i style="--h:100%;--c:var(--hi);--i:0"></i></div></div><div><small>${esc(x.t('s.lines.deleted'))}</small><b data-count="${d}" data-pre="−">−${x.n(d)}</b><div class="vb"><i style="--h:${Math.max(4, pct)}%;--c:var(--lo);--i:1"></i></div></div></div>`)
      + B(`${more(x, 'lines', 7)}<p class="foot fi" style="--i:8">${esc(x.t('s.lines.net'))} ${hl(`${x.s['volume.net'] >= 0 ? '+' : '−'}${x.n(Math.abs(x.s['volume.net']))}`)}</p>`);
  } },
  { id: 'calendar', act: 0, c: ['ink', 'white', 'mint', 'blue'], dur: 7500, interactive: true, html: (x) => {
    const bz = x.s['calendar.busiest'];
    return A(`<p class="k fi">${esc(x.t('s.calendar.k'))}</p><p class="say">${rv(esc(x.t('s.calendar.say')), 0)}</p>`)
      + V(`<div class="months" data-rove>${calendarHtml(x)}</div>`)
      + B(`<p class="foot fi" style="--i:9">${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}${bz ? `<br>${esc(x.t('s.calendar.busiest'))} ${hl(`${esc(dayLabel(x.locale, bz.date))} · ${esc(x.t('u.commits', { n: bz.commits }))}`)}` : ''}</p>`);
  } },
  { id: 'streak', act: 0, c: ['lemon', 'ink', 'blue', 'pink'], interactive: true, html: (x) => {
    const n = x.s['streak.longest']; const { first, before } = streakDots(n);
    let dots = ''; const st0 = x.s['streak.start']; for (let i = first; i <= n; i++) { const day = st0 ? addDays(st0, i - 1) : ''; dots += st0 && (x.s['calendar.days'][day] ?? 0) > 0 ? `<button type="button" style="--i:${i - before}"${i === n ? ' class="hot"' : ''} data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: x.s['calendar.days'][day] ?? 0 })}`)}">${i}</button>` : `<i style="--i:${i - before}"${i === n ? ' class="hot"' : ''}>${i}</i>`; }
    const range = x.s['streak.start'] && x.s['streak.end'] ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return A(`<p class="k fi">${esc(x.t('s.streak.k'))}</p><div class="huge" style="font-size:42cqw"><span data-count="${n}">${n}</span></div><p class="unit" style="color:var(--hi)">${rv(esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days')), 1)}</p>`)
      + V(`${before ? `<p class="sbefore fi">${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}<div class="streak" data-rove>${dots}</div>`)
      + B(`${more(x, 'streak', 7)}<p class="foot fi" style="--i:8">${esc(range)}</p>`);
  } },
  { id: 'biggest', act: 0, c: ['ink', 'white', 'mint', 'violet'], dur: 7500, interactive: true, html: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    return A(`<p class="k fi">${esc(x.t('s.biggest.k'))}</p><p class="say">${rv(esc(x.t('s.biggest.l1')), 0)}${rv(esc(x.t('s.biggest.l2')), 1)}</p>`)
      + V(`<div class="term"${dd(x, 'commit:biggest')}>${tl(esc(`$ git show --stat ${g.sha}`), 0, 'p')}${tl(esc(g.message), 1)}${tl(esc(g.repo), 2)}${tl(esc(`${g.files} ${x.t('u.files')}, `) + `<span class="a">+${x.n(g.additions)}</span> <span class="d">−${x.n(g.deletions)}</span>`, 3)}</div>`)
      + B(`<div class="duo"><div><b class="hl" data-count="${g.additions}" data-pre="+">+${x.n(g.additions)}</b><span>${esc(x.t('s.lines.added'))}</span></div><div><b data-count="${g.files}">${x.n(g.files)}</b><span>${esc(x.t('u.filesTouched'))}</span></div></div><p class="foot fi" style="--i:6">${esc(dayLabel(x.locale, g.date))}</p>`);
  } },
  { id: 'clock', act: 1, c: ['pink', 'ink', 'blue', 'lemon'], interactive: true, html: (x) => A(`<p class="k fi">${esc(x.t('s.clock.k'))}</p><p class="say">${rv(esc(x.t('s.clock.l1')), 0)}${rv(esc(x.t('s.clock.l2', { h: `${x.s['rhythm.peakHour']}:00` })), 1)}</p>`) + V(`<div class="dial">${clockHtml(x)}</div>`) + B(`<p class="foot fi" style="--i:8">${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</p>`) },
  { id: 'chrono', act: 1, c: ['ink', 'white', 'lemon', 'violet'], interactive: true, html: (x) => {
    const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
    return A(`<p class="k fi">${esc(x.t('s.chrono.k'))}</p><p class="h2">${rv(esc(x.t('s.chrono.l1')), 0)}${rv(hl(esc(x.t('s.chrono.' + kind))), 1)}</p>`)
      + V(`<svg class="gauge" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}"><defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#F2E63D"/><stop offset=".55" stop-color="#FF9AD5"/><stop offset="1" stop-color="#2E3BFF"/></linearGradient></defs><path class="arc" pathLength="1" d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#gg)" stroke-width="14" stroke-linecap="round"/><g class="needle" data-angle="${angle}" style="--a:${angle}deg"><line x1="100" y1="100" x2="100" y2="34" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="100" r="6" fill="currentColor"/></g><text x="14" y="116">${esc(x.t('s.chrono.lark').toUpperCase())}</text><text x="186" y="116" text-anchor="end">${esc(x.t('s.chrono.owl').toUpperCase())}</text></svg><p class="ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`)
      + B(`<div class="duo"><div><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></div><div><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></div></div>`);
  } },
  { id: 'words', act: 1, c: ['mint', 'ink', 'blue', 'white'], interactive: true, html: (x) => {
    const w = x.s['text.words']; const max = Math.max(1, ...w.map((v) => v.count)); const top = w[0] as { word: string; count: number };
    const cloud = w.map((v, i) => `<button type="button" style="--s:${(3.4 + Math.pow(v.count / max, 0.8) * 10.6).toFixed(1)}cqw;--i:${i}" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">${esc(v.word)}</button>`).join('');
    return A(`<p class="k fi">${esc(x.t('s.words.k'))}</p><p class="say">${rv(esc(x.t('s.words.l1')), 0)}${rv(esc(x.t('s.words.l2')) + ' ' + hl(esc(top.word)), 1)}</p>`)
      + V(`<div class="cloud" data-rove>${cloud}</div>`)
      + B(`<p class="foot fi" style="--i:9">${esc(x.t('s.words.times', { n: top.count }))}</p>`);
  } },
  { id: 'languages', act: 2, c: ['blue', 'white', 'lemon', 'pink'], interactive: true, html: (x) => {
    const w = waffle(x); const top = x.s['code.languages'][0] as { name: string };
    return A(`<p class="k fi">${esc(x.t('s.languages.k'))}</p><p class="say">${rv(esc(x.t('s.languages.l1')), 0)}${rv(esc(x.t('s.languages.l2')) + ' ' + hl(esc(top.name)), 1)}</p>`)
      + V(`<div class="waffle">${w.cells}</div>`)
      + B(`<div class="leg" data-rove>${w.legend}</div>${x.s['code.languagesEstimated'] ? `<p class="foot est" style="margin-top:3cqw;font-size:2.8cqw;opacity:.7">${esc(x.t('s.languages.estimated'))}</p>` : ''}`);
  } },
  { id: 'repos', act: 2, c: ['lemon', 'ink', 'blue', 'mint'], interactive: true, html: (x) => {
    const r = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...r.map((v) => v.commits));
    return A(`<p class="k fi">${esc(x.t('s.repos.k'))}</p><p class="say">${rv(esc(x.t('s.repos.l1')), 0)}${rv(esc(x.t('s.repos.l2')), 1)}</p>`)
      + V(`<ol class="rank" data-rove>${r.map((v, i) => `<li style="--i:${i}"><button type="button" class="rk" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}"><span class="n">${i + 1}</span><b>${esc(v.name)}</b><em>${x.n(v.commits)}</em><span class="t"><i style="--w:${Math.round((v.commits / max) * 100)}%;--i:${i}"></i></span></button></li>`).join('')}</ol>`);
  } },
  { id: 'pipes', act: 2, c: ['ink', 'white', 'mint', 'orange'], dur: 7500, interactive: true, html: (x) => {
    const pct = x.s['delivery.successPct'] as number; const bad = Math.max(0, Math.min(10, Math.round(((100 - pct) / 100) * 30)));
    const badIdx = new Set<number>(); for (let k = 0; k < bad; k++) badIdx.add(3 + k * 5);
    let dots = ''; for (let i = 0; i < 30; i++) dots += `<i${badIdx.has(i) ? ' class="bad"' : ''} style="--i:${i}"></i>`;
    return A(`<p class="k fi">${esc(x.t('s.pipes.k'))}</p><div class="huge" style="font-size:36cqw"><span class="hl" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</span></div><p class="say">${rv(esc(x.t('s.pipes.say')), 0)}</p>`)
      + V(`<div class="pipes">${dots}</div><div class="pillrow fi" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes"><span>${esc(x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number }))}</span></button>` : `<span>${esc(x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number }))}</span>`}${x.s['delivery.fixed'] ? `<span>${esc(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] }))}</span>` : ''}</div>`);
  } },
  { id: 'people', act: 3, c: ['cyan', 'ink', 'white', 'blue'], dur: 7500, interactive: true, html: (x) => {
    const im = x.s.impact as NonNullable<Stats['impact']>; const per = Math.max(1, Math.round(im.accounts / 72)); const tFrac = im.teachers && im.accounts ? im.teachers / im.accounts : 0.07;
    let dots = ''; const teachers = Math.max(1, Math.round(tFrac * 72));
    for (let i = 0; i < 72; i++) dots += `<i${i % Math.max(2, Math.floor(72 / teachers)) === 7 % Math.max(2, Math.floor(72 / teachers)) ? ' class="t"' : ''} style="--d:${i}"></i>`;
    return A(`<p class="k fi">${esc(x.t('s.people.k'))}</p><p class="say">${rv(esc(x.t('s.people.say')), 0)}</p><div class="huge" data-replay style="font-size:24cqw">${odo(im.accounts, x.n)}</div><p class="unit" style="color:var(--ink)">${rv(esc(x.t('s.people.unit')), 1)}</p>`)
      + V(`<div class="crowd">${dots}</div><div class="duo" style="margin-top:4cqw"><div><b data-count="${im.teachers ?? 0}">${x.n(im.teachers ?? 0)}</b><span>${esc(x.t('s.people.teachers'))}</span></div><div><b data-count="${im.students ?? 0}">${x.n(im.students ?? 0)}</b><span>${esc(x.t('s.people.students'))}</span></div></div>`)
      + B(`${more(x, 'impact', 7)}<p class="foot fi" style="--i:8">${esc(x.t('s.people.each', { n: x.n(per) }))}</p>`);
  } },
  { id: 'globe', act: 3, c: ['ink', 'white', 'cyan', 'orange'], fx: 'globe', dur: 8000, interactive: true, html: (x) => {
    const im = x.s.impact as NonNullable<Stats['impact']>;
    return A(`<p class="k fi">${esc(x.t('s.globe.k'))}</p><p class="say">${rv(esc(x.t('s.globe.sites', { n: im.sites ?? 0 })), 0)}${rv(esc(x.t('s.globe.in')) + ' ' + hl(esc(x.t('s.globe.countries', { n: im.countries ?? 0 }))), 1)}</p>`)
      + V(`<canvas class="globe" data-drag data-sites="${im.sites ?? 12}" aria-label="${esc(x.t('s.globe.alt'))}"></canvas>`)
      + B(more(x, 'reach', 5));
  } },
  { id: 'plugin', act: 3, c: ['blue', 'white', 'lemon', 'mint'], interactive: true, html: (x) => {
    const p = (x.s.impact as NonNullable<Stats['impact']>).topPlugin as NonNullable<NonNullable<Stats['impact']>['topPlugin']>;
    return A(`<p class="k fi">${esc(x.t('s.plugin.k'))}</p>${viewFor(x, 'plugin') ? `<button type="button" class="pname fi" style="--i:1" data-d="plugin">${esc(p.name)}</button>` : `<p class="pname fi" style="--i:1">${esc(p.name)}</p>`}<div class="huge" data-replay style="font-size:22cqw">${odo(p.accounts, x.n)}</div><p class="say">${rv(esc(x.t('s.plugin.say')), 0)}</p>`)
      + V(`<div data-rove>${sparkHtml(x)}</div>`);
  } },
  { id: 'pulse', act: 3, c: ['ink', 'white', 'pink', 'blue'], html: (x) => {
    const im = x.s.impact as NonNullable<Stats['impact']>;
    return A(`<p class="k fi">${esc(x.t('s.pulse.k'))}</p><p class="h2">${rv(esc(x.t('s.pulse.l1')), 0)}${rv(hl(esc(x.t('s.pulse.l2'))), 1)}</p>`)
      + V(`${ecgHtml()}<div class="tm"><div><span>${esc(x.t('s.pulse.first'))}</span><b>${esc(im.firstUse ? localTime(x.locale, im.firstUse) : '–')}</b></div><div><span>${esc(x.t('s.pulse.last'))}</span><b>${esc(im.lastUse ? localTime(x.locale, im.lastUse) : '–')}</b></div><div><span>${esc(x.t('s.pulse.peak'))}</span><b>${esc(im.peakHour ? localTime(x.locale, im.peakHour) : '–')}</b></div></div>`);
  } },
  { id: 'net', act: 4, c: ['violet', 'white', 'lemon', 'pink'], interactive: true, html: (x) => {
    const n = x.s['collab.network'] ?? []; const names = n.slice(0, 2).map((v) => hl(esc(v.login))).join(` ${esc(x.t('u.and'))} `);
    return A(`<p class="k fi">${esc(x.t('s.net.k'))}</p><p class="say">${rv(esc(x.t('s.net.say')), 0)}</p>`) + V(netHtml(x)) + B(`<p class="foot fi" style="--i:8">${esc(x.t('s.net.closest'))} ${names}</p>`);
  } },
  { id: 'reviews', act: 4, c: ['lemon', 'ink', 'blue', 'orange'], interactive: true, html: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0; const more = g >= r;
    return A(`<p class="k fi">${esc(x.t('s.reviews.k'))}</p><p class="say">${rv(esc(x.t(more ? 's.reviews.more1' : 's.reviews.less1')), 0)}${rv(esc(x.t(more ? 's.reviews.more2' : 's.reviews.less2')), 1)}</p>`)
      + V(`<div class="venn" data-rove><div class="c c1" style="--i:0"${dd(x, 'reviews')}><div><b data-count="${g}">${x.n(g)}</b><span>${esc(x.t('s.reviews.given'))}</span></div></div><div class="c c2" style="--i:1"${dd(x, 'reviews')}><div><b data-count="${r}">${x.n(r)}</b><span>${esc(x.t('s.reviews.received'))}</span></div></div></div>`)
      + B(x.s['collab.avgFirstReviewHours'] !== null ? `<p class="foot fi" style="--i:8">${esc(x.t('s.reviews.first'))} ${hl(esc(x.t('u.hours', { v: x.d(x.s['collab.avgFirstReviewHours'] as number) })))}</p>` : '');
  } },
  { id: 'growth', act: 5, c: ['ink', 'white', 'mint', 'lemon'], interactive: true, html: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const row = (id: string, label: string, a: number | null, b: number | null, unit: string, lowerBetter = false) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1); const delta = a ? Math.round(((b - a) / a) * 100) : 0; const good = lowerBetter ? delta <= 0 : delta >= 0;
      return `<li><button type="button" class="grb" data-d="growth:${id}" aria-label="${esc(label)}"><span class="gh"><span class="gp">${esc(label)}</span><b style="${good ? '' : 'color:var(--pink)'}">${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)} %</b></span><span class="r"><span>${esc(x.t('s.growth.h1'))}</span><span class="t"><i style="--w:${Math.round((a / max) * 100)}%;--c:rgba(255,255,255,.45);--i:0"></i></span><span>${x.n(a)}${esc(unit)}</span></span><span class="r"><span>${esc(x.t('s.growth.h2'))}</span><span class="t"><i style="--w:${Math.round((b / max) * 100)}%;--c:var(--hi);--i:1"></i></span><span>${x.n(b)}${esc(unit)}</span></span></button></li>`;
    };
    return A(`<p class="k fi">${esc(x.t('s.growth.k'))}</p><p class="say">${rv(esc(x.t('s.growth.l1')), 0)}${rv(esc(x.t('s.growth.l2')), 1)}</p>`)
      + V(`<ul class="gr" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '')}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</ul>`);
  } },
  { id: 'archetype', act: 5, c: ['ink', 'white', 'pink', 'blue'], fx: 'crystal', dur: 9000, interactive: true, html: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    return A(`<p class="k fi">${esc(x.t('s.archetype.k'))}</p><p class="say">${rv(esc(x.t('s.archetype.you')), 0)}</p><p class="arch">${rv(esc(label(x, 'archetype.' + a.id, a.id)), 1)}</p>${x.b.profile.modifier ? `<p class="say" style="margin-top:1cqw;color:var(--hi)">${rv(esc(label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier)), 2)}</p>` : ''}`)
      + V(`<div class="crys" data-drag><div class="scene" aria-hidden="true"><div class="cube"><i></i><i></i><i></i><i></i><i></i><i></i></div></div></div><div class="traits" data-rove>${traits(x.s).map((tr, i) => `<button type="button" class="trait" data-d="trait:${tr[0]}"><span>${esc(x.t('trait.' + tr[0]))}</span><b>${tr[1]}</b><span class="t"><i style="--w:${tr[1]}%;--i:${i}"></i></span></button>`).join('')}</div>`);
  } },
  { id: 'badges', act: 5, c: ['lemon', 'ink', 'blue', 'pink'], interactive: true, html: (x) => {
    const earned = x.b.profile.badges.slice(0, 6); const near = x.b.profile.near.slice(0, 2);
    const colors = ['var(--blue)', 'var(--pink)', 'var(--mint)', 'var(--orange)', 'var(--violet)', 'var(--white)'];
    const cells = [
      ...earned.map((e, i) => `<button type="button" class="bd" style="--i:${i};--c:${colors[i % 6]}" data-d="badge:${esc(e.id)}"><span class="hx">${icon(e.icon)}</span><span>${esc(label(x, 'badge.' + e.id, e.id))}</span></button>`),
      ...near.map((id, i) => `<button type="button" class="bd lock" style="--i:${earned.length + i}" data-d="badge:${esc(id)}"><span class="hx">${icon('key')}</span><span>${esc(label(x, 'badge.' + id, id))}</span></button>`),
    ];
    return A(`<p class="k fi">${esc(x.t('s.badges.k'))}</p><p class="say">${rv(esc(x.t('s.badges.l1')), 0)}${rv(esc(x.t('s.badges.l2', { n: earned.length })), 1)}</p>`)
      + V(`<div class="badges" data-rove>${cells.join('')}</div>`)
      + B(`<p class="foot fi" style="--i:9">${esc(near.length ? x.t('s.badges.near') : x.t('s.badges.all'))}</p>`);
  } },
  { id: 'print', act: 5, c: ['ink', 'white', 'orange', 'blue'], fx: 'print', dur: 9000, interactive: true, html: (x) => A(`<p class="k fi">${esc(x.t('s.print.k'))}</p><p class="say">${rv(esc(x.t('s.print.l1', { n: x.n(x.s['volume.commits']) })), 0)}${rv(esc(x.t('s.print.l2')), 1)}</p>`) + V(`<canvas class="print" data-drag aria-label="${esc(x.t('s.print.alt'))}"></canvas>`) + B(`<p class="foot fi" style="--i:7">${esc(x.t('s.print.foot'))}</p>`) },
  { id: 'share', act: 5, c: ['blue', 'white', 'lemon', 'pink'], fx: 'confetti', dur: 9000, interactive: true, html: (x) => {
    const a = x.b.profile.archetype; const name = a ? label(x, 'archetype.' + a.id, a.id) + (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '') : '';
    return `<canvas class="conf" aria-hidden="true"></canvas>` + A(`<p class="k fi">${esc(x.t('s.share.k'))}</p><p class="h2">${rv(esc(x.t('s.share.l1')), 0)}${rv(hl(esc(x.t('s.share.l2'))), 1)}</p>`)
      + V(`<div class="cards"><div class="sc sc1"><small>${esc(x.t('s.share.commits'))}</small><b>${x.n(x.s['volume.commits'])}</b></div><div class="sc sc2"><small>${esc(x.t('s.share.days'))}</small><b>${x.n(x.s['volume.activeDays'])}</b></div><div class="sc sc3"><small>${esc(x.t('s.share.arch'))}</small><b>${esc(name)}</b></div></div>`);
  } },
];

