/**
 * "Poster": Swiss and screen-printed posters. A strict grid, flat blocks of ink, figures so large the sheet crops them,
 * circles cut by an edge and overlapping discs.
 */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import { figureSvg } from '../../figures';
import { esc, rv } from '../../util';
import { A, V, B, dd, more, chronoKind, collaborators, traits, badgeCells, badgeSize, addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor } from '../../screens/parts';
import { tapVars } from '../../screens';
import type { Ctx } from '../../ctx';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const f2 = (v: number): string => v.toFixed(2);

/** Advance of each character of the poster lettering, in ems: it sizes the box of a figure drawn as one block. */
const advance = (ch: string): number => (/\d/.test(ch) ? (ch === '1' ? 0.46 : 0.65) : ch === '.' || ch === ',' || ch === ' ' || ch === ' ' || ch === ' ' ? 0.27 : ch === '%' ? 0.96 : ch === '+' || ch === '−' ? 0.66 : 0.64);
const measure = (s: string): number => Math.max(46, Math.round([...s].reduce((t, c) => t + advance(c), 0) * 100));

/** A figure set as one solid block that fills its box whatever the number of digits. */
function figure(text: string, cls = '', align = 'xMinYMid'): string {
  const w = measure(text);
  return `<svg class="po-fig ${cls}" viewBox="0 0 ${w} 74" preserveAspectRatio="${align} meet" role="img" aria-label="${esc(text)}"><text x="0" y="73.5" textLength="${w}" lengthAdjust="spacingAndGlyphs">${esc(text)}</text></svg>`;
}
/** The same figure turned a quarter, reading from the foot of the sheet upwards. */
function upright(text: string): string {
  const w = measure(text);
  return `<svg class="po-up" viewBox="0 0 74 ${w}" preserveAspectRatio="xMinYMax meet" role="img" aria-label="${esc(text)}"><text transform="translate(73.5 ${w}) rotate(-90)" x="0" y="0" textLength="${w}" lengthAdjust="spacingAndGlyphs">${esc(text)}</text></svg>`;
}

const kicker = (text: string): string => `<p class="po-k">${esc(text)}</p>`;
/** The headline, one line of the grid per entry. `html` entries are already escaped. */
const headline = (...lines: string[]): string => `<h4 class="po-h h2">${lines.map((l, i) => rv(l, i)).join('')}</h4>`;
const fact = (value: string, text: string): string => `<div class="po-fact"><b>${value}</b><span>${text}</span></div>`;

/** Splits a square into one rectangle per share, halving the rest in turns: a flat mosaic in which every part can be read. */
function mosaic(values: number[]): { x: number; y: number; w: number; h: number }[] {
  let x = 0; let y = 0; let w = 100; let h = 100;
  return values.map((v, i) => {
    if (i === values.length - 1) return { x, y, w, h };
    const rest = values.slice(i).reduce((t, n) => t + n, 0) || 1;
    const share = clamp(v / rest, 0.34, 0.68);
    if (i % 2 === 0) { const part = { x, y, w, h: h * share }; y += part.h; h -= part.h; return part; }
    const part = { x, y, w: w * share, h }; x += part.w; w -= part.w; return part;
  });
}

/** A block of a ring between two radii and two angles (in turns, from twelve o'clock). */
function block(r0: number, r1: number, a0: number, a1: number): string {
  const p = (r: number, a: number) => `${f2(r * Math.sin(a * 2 * Math.PI))} ${f2(-r * Math.cos(a * 2 * Math.PI))}`;
  return `M${p(r1, a0)}A${f2(r1)} ${f2(r1)} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${f2(r0)} ${f2(r0)} 0 0 0 ${p(r0, a0)}Z`;
}

const initials = (login: string): string => login.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?';
const archetypeName = (x: Ctx): string => {
  const a = x.b.profile.archetype;
  return a ? label(x, 'archetype.' + a.id, a.id) : '';
};

const screens: DesignModule['screens'] = {
  open: (x) => {
    const year = x.b.period.label;
    const lines = /^\d{4}$/.test(year) ? [year.slice(0, 2), year.slice(2)] : [year];
    return A(`<p class="po-k">${esc(x.t('s.open.k', { name: x.name }))}</p>`)
      + V(`<span class="po-disc" aria-hidden="true"></span><span class="po-bar" aria-hidden="true"></span><div class="po-year">${lines.map((l, i) => `<span class="po-yl" style="--i:${i}">${figure(l, '', 'xMinYMid')}</span>`).join('')}</div>`)
      + B(`${headline(esc(x.t('po.open.title1')), esc(x.t('po.open.title2')))}<p class="po-foot" data-more><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`);
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    return V(`<div class="po-tower">${upright(`+${x.n(g.additions)}`)}</div>`)
      + A(`${kicker(x.t('po.biggest.k'))}${headline(esc(x.t('po.biggest.l1')), esc(x.t('po.biggest.l2')))}`)
      + B(`<button type="button" class="po-msg"${dd(x, 'commit:biggest')}><span class="po-msg-t">${esc(g.message)}</span><span class="po-msg-r" title="${esc(g.repo)}">${esc(g.repo)}</span></button>`
        + `<div class="po-facts">${fact(`+${x.n(g.additions)}`, esc(x.t('s.lines.added')))}${fact(`−${x.n(g.deletions)}`, esc(x.t('s.lines.deleted')))}${fact(x.n(g.files), esc(x.t('u.filesTouched')))}${fact(esc(dayLabel(x.locale, g.date)), esc(g.sha.slice(0, 8)))}</div>`);
  },
  lines: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const net = x.s['volume.net'];
    const share = a + d > 0 ? clamp(a / (a + d), 0.32, 0.68) : 0.5;
    const side = (cls: string, value: string, text: string, grow: number) => `<div class="po-field ${cls}" style="--g:${f2(grow)}">${figure(value)}<span>${esc(text)}</span></div>`;
    return A(`${kicker(x.t('s.lines.k'))}${headline(esc(x.t('po.lines.l1')), esc(x.t('po.lines.l2')))}`)
      + V(`<div class="po-fields">${side('po-add', `+${x.n(a)}`, x.t('s.lines.added'), share)}${side('po-del', `−${x.n(d)}`, x.t('s.lines.deleted'), 1 - share)}</div>`)
      + B(`<p class="po-net"><span>${esc(x.t('s.lines.net'))}</span> <b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p>${more(x, 'lines', 6)}`);
  },
  commits: (x) => {
    const n = x.s['volume.commits'];
    const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits])); const max = Math.max(1, ...months.map((m) => by.get(m) ?? 0));
    const rows = months.map((m, i) => {
      const v = by.get(m) ?? 0; const inner = `<span class="po-mn">${esc(monthName(x.locale, m).replace('.', ''))}</span><span class="po-track"><i style="--w:${v ? Math.max(2, (v / max) * 100).toFixed(1) : 0}%;--i:${i}"></i></span><span class="po-mv">${v ? x.n(v) : ''}</span>`;
      return v > 0
        ? `<button type="button" class="po-row${v === max ? ' po-top' : ''}" data-d="month:${m}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
        : `<div class="po-row">${inner}</div>`;
    }).join('');
    return A(`${kicker(x.t('s.commits.k'))}<div class="po-total" data-replay>${figure(x.n(n))}</div>${headline(esc(x.t(n === 1 ? 'po.commits.one' : 'po.commits.many')))}`)
      + V(`<div class="po-rows" data-rove>${rows}</div>`)
      + B(`<p class="po-foot">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span></p>${more(x, 'commits', 8)}`);
  },
  calendar: (x) => {
    const days = x.s['calendar.days']; const max = Math.max(1, ...Object.values(days)); const bz = x.s['calendar.busiest'];
    const months = periodMonths(x.b).map((ym, k) => {
      const [y, m] = ym.split('-').map(Number) as [number, number]; const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
      let total = 0; let cells = '';
      for (let day = 1; day <= 31; day++) {
        const key = `${ym}-${String(day).padStart(2, '0')}`; const c = day <= len ? days[key] ?? 0 : 0; total += c;
        cells += c > 0
          ? `<button type="button" class="po-day${bz?.date === key ? ' po-best' : ''}" style="--s:${f2(0.42 + 0.66 * Math.sqrt(c / max))}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`
          : `<i class="${day <= len ? 'po-day' : 'po-day po-none'}"></i>`;
      }
      const name = monthName(x.locale, ym).replace('.', '');
      const head = total > 0
        ? `<button type="button" class="po-mh" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${x.t('u.commits', { n: total })}`)}">${esc(name)}</button>`
        : `<span class="po-mh">${esc(name)}</span>`;
      return `<div class="po-month" style="--i:${k}">${head}${cells}</div>`;
    }).join('');
    return A(`${kicker(x.t('s.calendar.k'))}${headline(esc(x.t('po.calendar.l1')), esc(x.t('po.calendar.l2')))}`)
      + V(`<div class="po-matrix" data-rove>${months}</div>`)
      + B(`<div class="po-facts">${fact(x.n(x.s['volume.activeDays']), esc(x.t('s.share.days')))}${bz ? fact(esc(dayLabel(x.locale, bz.date)), `${esc(x.t('s.calendar.busiest'))} ${esc(x.t('u.commits', { n: bz.commits }))}`) : ''}</div>`);
  },
  streak: (x) => {
    const n = x.s['streak.longest']; const { first, before } = streakDots(n); const start = x.s['streak.start'];
    const days = x.s['calendar.days'];
    const list = Array.from({ length: Math.max(0, n - first + 1) }, (_, k) => (start ? addDays(start, first + k - 1) : ''));
    const max = Math.max(1, ...list.map((d) => days[d] ?? 0));
    const stripes = list.map((day, k) => {
      const c = days[day] ?? 0; const st = `style="--h:${(44 + 56 * (c / max)).toFixed(1)}%;--i:${k}"`;
      return c > 0 ? `<button type="button" class="po-stripe" ${st} data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: c })}`)}"></button>` : `<i class="po-stripe" ${st}></i>`;
    }).join('');
    const range = start && x.s['streak.end'] ? `${dayLabel(x.locale, start)} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return A(`${kicker(x.t('s.streak.k'))}<div class="po-total" data-replay>${figure(x.n(n))}</div>${headline(esc(x.t(n === 1 ? 'po.streak.one' : 'po.streak.many')))}`)
      + V(`<div class="po-stripes" data-rove>${stripes}</div>`)
      + B(`<p class="po-foot">${range ? `<span>${esc(range)}</span>` : ''}${before ? `<span>${esc(x.t('s.streak.before', { n: before }))}</span>` : ''}</p>${more(x, 'streak', 6)}`);
  },
  clock: (x) => {
    const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
    const cells = h.map((v, i) => {
      const cls = `po-hour${i >= 21 || i < 5 ? ' po-night' : ''}${i === peak ? ' po-peak' : ''}`; const n = `<span>${String(i).padStart(2, '0')}</span>`;
      return v > 0
        ? `<button type="button" class="${cls}" style="--s:${f2(0.2 + 0.95 * Math.sqrt(v / max))};--i:${i}" data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`)}"><b></b>${n}</button>`
        : `<div class="${cls}" style="--s:0;--i:${i}">${n}</div>`;
    }).join('');
    return A(`${kicker(x.t('po.clock.k'))}<div class="po-total">${figure(`${String(peak).padStart(2, '0')}:00`)}</div>`)
      + V(`<div class="po-hours" data-rove>${cells}</div>`)
      + B(`<p class="po-foot">${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</p>`);
  },
  chrono: (x) => {
    const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = clamp(Math.round(score * 2.4), -80, 80); const pct = Math.round(((angle + 90) / 180) * 100);
    const early = x.s['rhythm.earliest']; const late = x.s['rhythm.latest'];
    return A(`${kicker(x.t('s.chrono.k'))}${headline(esc(x.t('po.chrono.' + kind)))}<p class="ro po-ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`)
      + B(early || late ? `<div class="po-facts">${early ? fact(esc(early), esc(x.t('s.chrono.earliest'))) : ''}${late ? fact(esc(late), esc(x.t('s.chrono.latest'))) : ''}</div>` : '')
      + V(`<div class="po-ends" aria-hidden="true"><span>${esc(x.t('s.chrono.endLark'))}</span><span>${esc(x.t('s.chrono.endOwl'))}</span></div><svg class="gauge po-gauge" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}"><path class="po-lark" d="M0 100A100 100 0 0 1 100 0V100Z"/><path class="po-owl" d="M100 0A100 100 0 0 1 200 100H100Z"/><g class="needle" data-angle="${angle}" style="--a:${angle}deg"><path d="M94 100L98 8H102L106 100Z"/><circle cx="100" cy="100" r="16"/></g><rect class="po-base" x="0" y="100" width="200" height="18"/></svg>`);
  },
  languages: (x) => {
    const all = x.s['code.languages']; const langs = all.slice(0, 5); const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
    const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
    const rects = mosaic(parts.map((p) => p.pct));
    const blocks = parts.map((p, i) => {
      const r = rects[i]!; const foot = r.y + r.h > 99 ? ' po-last' : '';
      const inner = `<span class="po-ln">${esc(p.name)}</span><span class="po-lp">${x.d(p.pct)}&#160;%</span>`;
      const st = `style="left:${f2(r.x)}%;top:${f2(r.y)}%;width:${f2(r.w)}%;height:${f2(r.h)}%;--i:${i}"`;
      return viewFor(x, p.key)
        ? `<button type="button" class="po-lang po-c${i}${foot}" ${st} title="${esc(p.name)}" data-d="${esc(p.key)}">${inner}</button>`
        : `<div class="po-lang po-c${i}${foot}" ${st} title="${esc(p.name)}">${inner}</div>`;
    }).join('');
    const top = all[0] as { name: string };
    return A(`${kicker(x.t('s.languages.k'))}${headline(esc(top.name), esc(x.t('po.languages.say')))}`)
      + V(`<div class="po-mosaic" data-rove>${blocks}</div>`)
      + B(x.s['code.languagesEstimated'] ? `<p class="po-foot">${esc(x.t('s.languages.estimated'))}</p>` : '');
  },
  words: (x) => {
    const w = x.s['text.words'].slice(0, 12); const top = w[0] as { word: string; count: number }; const max = Math.max(1, top.count);
    const word = (v: { word: string; count: number }, i: number) => `<button type="button" class="po-word" style="--s:${f2(Math.sqrt(v.count / max))};--i:${i}" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}"><span>${esc(v.word)}</span><small>${x.n(v.count)}</small></button>`;
    return A(`${kicker(x.t('s.words.k'))}${headline(esc(x.t('po.words.l1')), esc(x.t('po.words.l2')))}`)
      + V(`<div class="po-specimen" data-rove><button type="button" class="po-first" data-d="word:${esc(top.word)}" aria-label="${esc(`${top.word} · ${x.t('s.words.times', { n: top.count })}`)}">${wordFigure(top.word)}<small>${esc(x.t('s.words.times', { n: top.count }))}</small></button>${w.length > 1 ? `<div class="po-list">${w.slice(1).map(word).join('')}</div>` : ''}</div>`);
  },
  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...r.map((v) => v.commits));
    const rows = r.map((v, i) => `<li style="--i:${i};--s:${f2(Math.sqrt(v.commits / max))}"><button type="button" class="po-repo" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}"><span class="po-dot" aria-hidden="true"></span><span class="po-rn" title="${esc(v.name)}">${esc(v.name)}</span><span class="po-rv">${esc(x.t('u.commits', { n: v.commits }))}</span></button></li>`).join('');
    return A(`${kicker(x.t('s.repos.k'))}${headline(esc(x.t('po.repos.l1')), esc(x.t('po.repos.l2')))}`)
      + V(`<ol class="po-repos" data-rove>${rows}</ol>`);
  },
  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number; const total = x.s['delivery.pipelines'] as number;
    const bad = clamp((100 - pct) / 100, 0, 1);
    // The failed share is one wedge of the disc, turned towards the middle of the sheet, where the crop never reaches it.
    const a0 = 0.75 - bad / 2;
    const wedge = bad >= 0.999 ? '<circle class="po-bad" r="100"/>' : bad > 0 ? `<path class="po-bad" d="${block(0.01, 100, a0, a0 + Math.max(0.008, bad))}"/>` : '';
    const runs = esc(x.t(total === 1 ? 'po.pipes.runs.one' : 'po.pipes.runs.many'));
    const fixed = x.s['delivery.fixed'];
    return A(`${kicker(x.t('s.pipes.k'))}<div class="po-total">${figure(`${Math.round(pct)}%`)}</div>${headline(esc(x.t('po.pipes.say')))}`)
      + V(`<svg class="po-pie" viewBox="-100 -100 200 200" aria-hidden="true"${dd(x, 'pipes')}><circle class="po-good" r="100"/>${wedge}<circle class="po-hole" r="26"/></svg>`)
      + B(`<div class="po-facts">${viewFor(x, 'pipes') ? `<button type="button" class="po-fact" data-d="pipes"><b>${x.n(total)}</b><span>${runs} ›</span></button>` : fact(x.n(total), runs)}${fixed ? fact(x.n(fixed), esc(x.t(fixed === 1 ? 'po.pipes.fixed.one' : 'po.pipes.fixed.many'))) : ''}</div>`);
  },
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0;
    const share = g + r > 0 ? clamp(g / (g + r), 0.34, 0.66) : 0.5;
    const left = share * 100 + 13; const right = share * 100 - 13;
    const open = viewFor(x, 'reviews');
    const half = (cls: string, body: string) => (open ? `<button type="button" class="po-half ${cls}" data-d="reviews">${body}</button>` : `<div class="po-half ${cls}">${body}</div>`);
    const first = x.s['collab.avgFirstReviewHours'];
    return A(`${kicker(x.t('s.reviews.k'))}${headline(esc(x.t('po.reviews.l1')), esc(x.t('po.reviews.l2')))}`)
      + V(`<div class="po-split"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="po-given" d="M0 0H100V${f2(right)}L0 ${f2(left)}Z"/><path class="po-got" d="M0 ${f2(left)}L100 ${f2(right)}V100H0Z"/></svg>`
        + half('po-h1', `${figure(x.n(g))}<span>${esc(x.t('s.reviews.given'))}</span>`)
        + `${half('po-h2', `${figure(x.n(r), '', 'xMaxYMid')}<span>${esc(x.t('s.reviews.received'))}</span>`)}</div>`)
      + B(first !== null ? `<p class="po-net"><span>${esc(x.t('s.reviews.first'))}</span> <b>${esc(x.t('u.hours', { v: x.d(first as number) }))}</b></p>` : '');
  },
  net: (x) => {
    const people = collaborators(x); const total = people.length || 1;
    let discs = ''; const marks: string[] = [];
    people.forEach((p, i) => {
      const a = (-90 + (total < 3 ? 40 : 0) + (i * 360) / total) * (Math.PI / 180);
      const r = 11 + 6 * p.closeness; const overlap = r * (0.12 + 1.2 * p.closeness); const far = 21 + r - overlap;
      const at = (d: number) => [f2(50 + d * Math.cos(a)), f2(50 + d * Math.sin(a))] as const;
      const [cx, cy] = at(far); const [tx, ty] = at(Math.max(far + r * 0.38, 27));
      discs += `<g class="po-peer po-c${i}" style="--i:${i}" role="button" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}"${dd(x, 'person:' + p.login)}><circle cx="${cx}" cy="${cy}" r="${f2(r)}"/></g>`;
      marks.push(`<text x="${tx}" y="${ty}">${esc(initials(p.login))}</text>`);
    });
    const list = people.map((p, i) => `<li><button type="button" class="po-who po-c${i}" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}"><i aria-hidden="true">${esc(initials(p.login))}</i><span title="${esc(p.login)}">${esc(p.login)}</span><b>${x.n(p.count)}</b></button></li>`).join('');
    return A(`${kicker(x.t('s.net.k'))}${headline(esc(x.t('po.net.l1')), esc(x.t('po.net.l2')))}`)
      + V(`<svg class="po-discs" viewBox="10 10 80 80" role="img" aria-label="${esc(x.t('s.net.alt'))}"><circle class="po-me" cx="50" cy="50" r="21"/>${discs}<g class="po-marks">${marks.join('')}<text class="po-you" x="50" y="50">${esc(x.t('s.net.me'))}</text></g></svg>`)
      + B(`<ol class="po-people" data-rove>${list}</ol>`);
  },
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, lowerBetter = false) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1); const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const change = delta === 0 ? x.t('jx.same') : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} %`;
      const y = (v: number) => f2(100 - Math.max(6, (v / max) * 100));
      const up = lowerBetter ? delta < 0 : delta > 0;
      return `<li><button type="button" class="po-grow${up ? ' po-better' : ''}" data-d="growth:${id}" aria-label="${esc(`${name} · ${x.n(a)}${unit} → ${x.n(b)}${unit} · ${change}`)}">`
        + `<span class="po-gh"><span>${esc(name)}</span><b>${esc(change)}</b></span><span class="po-gv po-ga"><b>${x.n(a)}${esc(unit)}</b><small>${esc(x.t(g.until ? 's.growth.p1' : 's.growth.h1'))}</small></span>`
        + `<svg class="po-wedge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${y(a)}L100 ${y(b)}V100H0Z"/></svg>`
        + `<span class="po-gv po-gb"><b>${x.n(b)}${esc(unit)}</b><small>${esc(x.t(g.until ? 's.growth.p2' : 's.growth.h2'))}</small></span></button></li>`;
    };
    return A(`${kicker(x.t('s.growth.k'))}${headline(esc(x.t('po.growth.l1')), esc(x.t('po.growth.l2')))}`)
      + V(`<ul class="po-growth" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '')}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</ul>`)
      + B(g.until ? `<p class="po-foot">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>` : '');
  },
  print: (x) => {
    const days = x.s['calendar.days']; const months = periodMonths(x.b); const max = Math.max(1, ...Object.values(days));
    const pitch = 78 / Math.max(1, months.length);
    let rings = '';
    months.forEach((ym, m) => {
      const r = 20 + m * pitch;
      rings += `<circle class="po-guide" r="${f2(r)}"/>`;
      for (let day = 1; day <= 31; day++) {
        const key = `${ym}-${String(day).padStart(2, '0')}`; const c = days[key] ?? 0;
        if (c <= 0) continue;
        const weight = Math.sqrt(c / max);
        rings += `<path class="po-b po-t${weight > 0.72 ? 3 : weight > 0.45 ? 2 : 1}" style="--i:${m}" d="${block(r, r + pitch * (0.3 + 0.62 * weight), (day - 1) / 31, (day - 0.12) / 31)}" role="button" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}" data-d="day:${key}"/>`;
      }
    });
    return A(`${kicker(x.t('s.print.k'))}${headline(esc(x.t('po.print.l1')), esc(x.t('po.print.l2')))}`)
      + V(`<svg class="po-rings" viewBox="-100 -100 200 200" role="group" aria-label="${esc(x.t('po.print.alt'))}" data-rove>${rings}</svg>`)
      + B(`<p class="po-foot">${esc(x.t('po.print.foot'))}</p>`);
  },
  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x);
    return A(`${kicker(x.t('s.badges.k'))}${headline(esc(x.t('po.badges.l1')), esc(x.t('po.badges.l2')))}`)
      + V(`<div class="po-stamps" data-rove data-size="${badgeSize(cells.length)}">${cells.join('')}</div>`)
      + B(`<p class="po-foot"><b>${esc(x.t(earned === 1 ? 'po.badges.count.one' : 'po.badges.count.many', { n: earned }))}.</b> <span>${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</span></p>`);
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>; const name = archetypeName(x); const mod = x.b.profile.modifier;
    const rows = traits(x.s).map(([id, v], i) => {
      const units = Array.from({ length: 10 }, (_, k) => `<i${k < Math.round(v / 10) ? ' class="on-u"' : ''}></i>`).join('');
      return `<button type="button" class="po-trait" style="--i:${i}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><span class="po-units" aria-hidden="true">${units}</span><b>${v}</b></button>`;
    }).join('');
    return A(`${kicker(x.t('po.archetype.k'))}<h4 class="po-h po-arch h2">${esc(name)}</h4>${mod ? `<p class="po-mod">${esc(label(x, 'modifier.' + mod, mod))}</p>` : ''}`)
      + V(`<div class="po-seal"><button type="button" class="fig po-emblem" aria-label="${esc(name)}">${figureSvg(a.id, a.emblem)}</button></div>`)
      + B(`<div class="po-traits" data-rove>${rows}</div>`);
  },
  share: (x) => {
    const name = archetypeName(x); const mod = x.b.profile.modifier;
    const full = name + (name && mod ? ' ' + label(x, 'modifier.' + mod, mod) : '');
    return A(`<p class="po-k">${esc(`${x.name} · ${x.b.period.label}`)}</p>${headline(esc(x.t('po.share.l1')))}`)
      + V(`<div class="po-wall"><div class="po-w po-w1" style="--i:0">${figure(x.n(x.s['volume.commits']))}<span>${esc(x.t('s.share.commits'))}</span></div>`
        + `<div class="po-w po-w2" style="--i:1">${figure(x.n(x.s['volume.activeDays']))}<span>${esc(x.t('s.share.days'))}</span></div>`
        + `<div class="po-w po-w3" style="--i:2" aria-hidden="true"><i></i></div>`
        + (full ? `<div class="po-w po-w4" style="--i:3"><b>${esc(full)}</b><span>${esc(x.t('s.share.arch'))}</span></div>` : '')
        + '</div>');
  },
};

/** The word most used, set as one block across the sheet. */
function wordFigure(word: string): string {
  const w = Math.max(160, [...word].length * 60);
  return `<svg class="po-fig" viewBox="0 0 ${w} 100" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><text x="0" y="76" textLength="${w}" lengthAdjust="spacingAndGlyphs">${esc(word)}</text></svg>`;
}

export default screens;
