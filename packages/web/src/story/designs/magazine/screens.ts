/**
 * The year as an issue of a magazine: a cover, an editorial, the figures, a day in the life, the features, the people, the
 * profile and the back cover. Paper, serif, columns, fine rules and drawings.
 */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import type { Ctx } from '../../ctx';
import { figureSvg } from '../../figures';
import { breakParts, esc } from '../../util';
import { A, V, B, dd, more, chronoKind, traits, badgeCells, badgeSize, addDays, dayLabel, label, monthName, periodMonths, streakDots, collaborators, viewFor } from '../../screens/parts';
import { tapVars } from '../../screens';
import { bust, coverArt, envelope, fleuron, hatchCircle, lark, moon, owl, postmark, sun } from './art';

/** `key.one` for one, `key.other` for none or many, with the number written as the reader writes it. */
const many = (x: Ctx, key: string, n: number): string => x.t(`${key}.${n === 1 ? 'one' : 'other'}`, { n: x.n(n) });

const kicker = (x: Ctx, key: string): string => `<p class="mz-k fi">${esc(x.t(key))}</p>`;
/** A headline set in lines that rise one after the other. */
const headline = (lines: string[], cls = 'say'): string => `<h3 class="${cls} mz-hl">${lines.map((l, i) => `<span class="rv" style="--i:${i}"><span>${l}</span></span>`).join('')}</h3>`;
const em = (s: string): string => `<em>${s}</em>`;
const note = (html: string, i = 6): string => `<p class="mz-note fi" style="--i:${i}">${html}</p>`;
/** A long name that may wrap after its separators, never in the middle of a word. */
const soft = (s: string): string => breakParts(s).map(esc).join('<wbr>');
const signed = (x: Ctx, v: number): string => `${v >= 0 ? '+' : '−'}${x.n(Math.abs(v))}`;

/** The months of the period with what each day of them holds. */
function months(x: Ctx): { ym: string; days: { key: string; n: number }[]; total: number }[] {
  return periodMonths(x.b).map((ym) => {
    const [y, m] = ym.split('-').map(Number) as [number, number];
    const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const days = Array.from({ length: len }, (_, i) => { const key = `${ym}-${String(i + 1).padStart(2, '0')}`; return { key, n: x.s['calendar.days'][key] ?? 0 }; });
    return { ym, days, total: days.reduce((t, d) => t + d.n, 0) };
  });
}

const open: DesignModule['screens']['open'] = (x) => {
  const word = x.s['text.words'][0]?.word; const commits = x.s['volume.commits'];
  const teaser = (k: string, v: string) => `<li><small>${esc(x.t(k))}</small><span>${v}</span></li>`;
  const list = [
    commits > 0 ? teaser('mz.open.figures', esc(many(x, 'mz.open.commits', commits))) : '',
    word ? teaser('mz.open.word', em(soft(word))) : '',
  ].join('');
  return `<div class="mz-mast"><p class="mz-over fi"><span>${esc(x.t('mz.open.annual'))}</span><span>${esc(x.b.period.label)}</span></p><p class="mega" aria-hidden="true">${esc(x.t('mz.open.name'))}</p></div>`
    + A(`${headline([esc(x.t('s.open.l1')), esc(x.t('s.open.l2')) + ' ' + em(esc(x.t('s.open.l3')))])}<p class="mz-for fi" style="--i:3">${esc(x.t('mz.open.for'))} <b title="${esc(x.name)}">${soft(x.name)}</b></p>`)
    + V(coverArt())
    + B(`${list ? `<ul class="mz-teasers fi" style="--i:5">${list}</ul>` : ''}<p class="mz-turn fi" data-more style="--i:7"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`);
};

const words: DesignModule['screens']['words'] = (x) => {
  const w = x.s['text.words'].slice(0, 13); const top = w[0] as { word: string; count: number }; const rest = w.slice(1);
  return A(`${kicker(x, 'mz.words.k')}<p class="mz-dek fi">${esc(x.t('mz.words.dek'))}</p>
    <button type="button" class="mz-pull fi" style="--i:2" data-d="word:${esc(top.word)}" aria-label="${esc(`${top.word} · ${many(x, 'mz.times', top.count)}`)}"><span class="h2">${esc(top.word)}</span><span class="mz-times">${esc(many(x, 'mz.words.written', top.count))}</span></button>`)
    + V(rest.length ? `<p class="mz-sub fi" style="--i:3">${esc(x.t('mz.words.index'))}</p><ol class="mz-index" data-rove>${rest.map((v, i) => `<li class="fi" style="--i:${4 + i * 0.5}"><button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${many(x, 'mz.times', v.count)}`)}"><span title="${esc(v.word)}">${esc(v.word)}</span><i></i><b>${x.n(v.count)}</b></button></li>`).join('')}</ol>` : '');
};

const commits: DesignModule['screens']['commits'] = (x) => {
  const all = months(x); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = all.map((m) => by.get(m.ym) ?? m.total); const best = Math.max(0, ...vals);
  const peak = Math.max(1, ...all.flatMap((m) => m.days.map((d) => d.n)));
  const panels = all.map((m, i) => {
    const v = vals[i] as number;
    const bars = m.days.map((d, k) => (d.n ? `<rect x="${k}" y="${(20 - Math.max(1.5, (d.n / peak) * 20)).toFixed(1)}" width=".8" height="${Math.max(1.5, (d.n / peak) * 20).toFixed(1)}"/>` : '')).join('');
    const inner = `<span class="mz-mn">${esc(monthName(x.locale, m.ym))}</span><b>${x.n(v)}</b><svg viewBox="0 0 31 20" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
    return v > 0
      ? `<button type="button" class="mz-sm${v === best ? ' best' : ''}" style="--i:${i}" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
      : `<div class="mz-sm none" style="--i:${i}">${inner}</div>`;
  }).join('');
  const total = x.s['volume.commits']; const per = x.s['volume.perDay'];
  return A(`${kicker(x, 'mz.commits.k')}<div class="mz-figure"><p class="mz-lead fi">${esc(x.t('s.commits.say'))}</p><p class="huge" data-replay><span data-count="${total}">${x.n(total)}</span></p><p class="mz-unit fi" style="--i:2">${esc(x.t(total === 1 ? 'mz.commit' : 'mz.commitsWord'))}<sup>*</sup></p></div>`)
    + V(`<div class="mz-smalls" data-rove>${panels}</div><p class="mz-caption fi" style="--i:6">${esc(x.t('mz.commits.fig'))}</p>`)
    + B(`${note(`<sup>*</sup> ${per > 0 ? `${esc(x.t('s.commits.perDay', { v: x.d(per) }))} · ` : ''}${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}`, 7)}${more(x, 'commits', 8)}`);
};

const calendar: DesignModule['screens']['calendar'] = (x) => {
  const all = months(x); const peak = Math.max(1, ...all.flatMap((m) => m.days.map((d) => d.n))); const bz = x.s['calendar.busiest'];
  let d = 0;
  const rows = all.map((m) => {
    const cells = Array.from({ length: 31 }, (_, i) => {
      const day = m.days[i];
      if (!day) return '<s></s>';
      if (!day.n) return '<i></i>';
      const l = Math.min(4, Math.ceil((day.n / peak) * 4));
      return `<button type="button" class="c l${l}${bz?.date === day.key ? ' best' : ''}" style="--d:${d++}" data-d="day:${day.key}" aria-label="${esc(`${dayLabel(x.locale, day.key)} · ${x.t('u.commits', { n: day.n })}`)}"></button>`;
    }).join('');
    const name = esc(monthName(x.locale, m.ym).replace('.', ''));
    const head = m.total > 0 ? `<button type="button" class="mn" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${x.t('u.commits', { n: m.total })}`)}">${name}</button>` : `<small class="mn">${name}</small>`;
    return `<div class="mz-row">${head}${cells}</div>`;
  }).join('');
  const scale = `<div class="mz-row mz-scale" aria-hidden="true"><small></small>${Array.from({ length: 31 }, (_, i) => `<small>${i % 7 === 0 ? i + 1 : ''}</small>`).join('')}</div>`;
  return A(`${kicker(x, 'mz.calendar.k')}${headline([esc(x.t('mz.calendar.l1')), em(esc(x.t('mz.calendar.l2')))])}`)
    + V(`<div class="mz-almanac" data-rove>${scale}${rows}</div>`)
    + B(`<div class="mz-facts fi" style="--i:6"><p><b>${x.n(x.s['volume.activeDays'])}</b><span>${esc(x.t(x.s['volume.activeDays'] === 1 ? 'mz.calendar.day' : 'mz.calendar.days'))}</span></p>${bz ? `<p class="mz-best"><b>${esc(dayLabel(x.locale, bz.date))}</b><span>${esc(x.t('mz.calendar.best'))} · ${esc(x.t('u.commits', { n: bz.commits }))}</span></p>` : ''}</div>`);
};

const streak: DesignModule['screens']['streak'] = (x) => {
  const n = x.s['streak.longest']; const { first, before } = streakDots(n); const start = x.s['streak.start'];
  const stroke = (i: number): string => {
    const day = start ? addDays(start, i - 1) : ''; const v = day ? (x.s['calendar.days'][day] ?? 0) : 0; const cls = `t${(i - first) % 5}${i === n ? ' last' : ''}`;
    return v > 0
      ? `<button type="button" class="${cls}" style="--i:${i - first}" data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: v })}`)}"></button>`
      : `<i class="${cls}" style="--i:${i - first}"></i>`;
  };
  let groups = '';
  for (let i = first; i <= n; i += 5) groups += `<div class="mz-five">${Array.from({ length: Math.min(5, n - i + 1) }, (_, k) => stroke(i + k)).join('')}</div>`;
  const range = x.s['streak.start'] && x.s['streak.end'] ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
  return A(`${kicker(x, 'mz.streak.k')}<div class="mz-serial"><p class="huge"><span data-count="${n}">${x.n(n)}</span></p><p class="mz-unit fi">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>`)
    + V(`${before ? `<p class="mz-before fi">${esc(many(x, 'mz.streak.before', before))}</p>` : ''}<div class="mz-tally" data-rove>${groups}</div>`)
    + B(`<p class="mz-note fi" style="--i:6">${esc(x.t('mz.streak.note'))}${range ? ` <span>${esc(range)}</span>` : ''}</p>${more(x, 'streak', 7)}`);
};

const lines: DesignModule['screens']['lines'] = (x) => {
  const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const rows = 14;
  // The page of proofs: of its fourteen lines, as many are struck through as deleted lines there are among all the changed.
  const struck = d > 0 ? Math.max(1, Math.min(a > 0 ? rows - 1 : rows, Math.round((d / (a + d)) * rows))) : 0;
  const widths = [96, 88, 100, 72, 93, 84, 98, 58, 90, 97, 80, 94, 86, 66];
  const text = widths.map((w, i) => {
    const out = Math.floor(((i + 1) * struck) / rows) > Math.floor((i * struck) / rows);
    return `<span class="mz-line${out ? ' out' : ''}${i === 0 || i === 8 ? ' indent' : ''}" style="--w:${w}%;--i:${i}"><i></i></span>`;
  }).join('');
  const long = Math.max(x.n(a).length, x.n(d).length) > 7;
  return A(`${kicker(x, 'mz.lines.k')}${headline([esc(x.t('mz.lines.l1')), em(esc(x.t('mz.lines.l2')))])}`)
    + V(`<div class="mz-proof" aria-hidden="true">${text}</div>`)
    + B(`<div class="mz-marks${long ? ' long' : ''}"><p class="add fi" style="--i:4"><b data-count="${a}" data-pre="+">+${x.n(a)}</b><span>${esc(x.t('mz.lines.added'))}</span></p><p class="del fi" style="--i:5"><b data-count="${d}" data-pre="−">−${x.n(d)}</b><span>${esc(x.t('mz.lines.deleted'))}</span></p></div>${note(`${esc(x.t('s.lines.net'))} <b>${signed(x, x.s['volume.net'])}</b>`, 6)}${more(x, 'lines', 7)}`);
};

const clock: DesignModule['screens']['clock'] = (x) => {
  const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
  const row = (i: number) => {
    const v = h[i] ?? 0; const hh = String(i).padStart(2, '0');
    const inner = `<span class="hh">${hh}</span><span class="tr"><i style="--w:${((v / max) * 100).toFixed(1)}%;--i:${i % 12}"></i></span><span class="nn">${v > 0 ? x.n(v) : ''}</span>`;
    return v > 0
      ? `<button type="button" class="mz-hour${i === peak ? ' peak' : ''}" data-d="hour:${i}" aria-label="${esc(`${hh}:00 · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
      : `<div class="mz-hour">${inner}</div>`;
  };
  const half = (from: number, orb: string) => `<div class="mz-half"><p>${orb}<span>${String(from).padStart(2, '0')}–${from + 11} h</span></p>${Array.from({ length: 12 }, (_, i) => row(from + i)).join('')}</div>`;
  return A(`${kicker(x, 'mz.clock.k')}${headline([esc(x.t('s.clock.l1')), em(esc(x.t('s.clock.l2', { h: `${peak}:00` })))])}`)
    + V(`<div class="mz-diary" data-rove>${half(0, moon())}${half(12, sun())}</div>`)
    + B(note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) })), 7));
};

const chrono: DesignModule['screens']['chrono'] = (x) => {
  const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
  const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
  let ticks = '';
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI + (i * Math.PI) / 36; const r = i % 6 === 0 ? 66 : 72;
    ticks += `M${(100 + Math.cos(a) * r).toFixed(1)} ${(100 + Math.sin(a) * r).toFixed(1)}L${(100 + Math.cos(a) * 78).toFixed(1)} ${(100 + Math.sin(a) * 78).toFixed(1)}`;
  }
  const dial = `<svg class="gauge mz-art" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">
    <path class="w-mint" d="M100 100V22a78 78 0 0 1 78 78z"/><path class="w-orange" d="M22 100a78 78 0 0 1 78-78v78z"/>
    <path class="line" d="M16 100a84 84 0 0 1 168 0M22 100a78 78 0 0 1 156 0M10 100h180"/><path class="thin" d="${ticks}"/>
    ${lark(-2, 2)}${owl(164, 2)}
    <g class="needle" data-angle="${angle}" style="--a:${angle}deg"><path class="hand" d="M97 100L100 28l3 72z"/><path class="line" d="M100 100v14"/></g><circle class="paper line" cx="100" cy="100" r="7"/><circle class="dot" cx="100" cy="100" r="2"/>
    <text x="10" y="114">${esc(x.t('s.chrono.endLark').toUpperCase())}</text><text x="190" y="114" text-anchor="end">${esc(x.t('s.chrono.endOwl').toUpperCase())}</text></svg>`;
  return A(`${kicker(x, 'mz.chrono.k')}${headline([esc(x.t('s.chrono.l1')), em(esc(x.t('s.chrono.' + kind)))])}`)
    + V(`${dial}<p class="ro mz-ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`)
    + B(`<div class="mz-times2 fi" style="--i:6"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`);
};

const biggest: DesignModule['screens']['biggest'] = (x) => {
  const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
  const shown = Math.min(36, g.files);
  const pages = Array.from({ length: shown }, (_, i) => `<i style="--i:${i}"></i>`).join('');
  return A(`${kicker(x, 'mz.biggest.k')}${headline([esc(x.t('s.biggest.l1')), em(esc(x.t('s.biggest.l2')))])}<p class="mz-by fi" style="--i:3"><span title="${esc(g.repo)}">${soft(g.repo)}</span><span>${esc(dayLabel(x.locale, g.date))} · ${esc(String(g.sha).slice(0, 8))}</span></p>`)
    + V(`<div class="mz-story"${dd(x, 'commit:biggest')}><blockquote class="mz-msg fi" style="--i:4" title="${esc(g.message)}"><span>${esc(g.message)}</span></blockquote>
      <figure class="fi" style="--i:5"><div class="mz-pages" aria-hidden="true">${pages}${g.files > shown ? '<em>…</em>' : ''}</div><figcaption>${esc(many(x, 'mz.biggest.fig', g.files))}</figcaption></figure>
      <p class="mz-delta${Math.max(x.n(g.additions).length, x.n(g.deletions).length) > 7 ? ' long' : ''} fi" style="--i:6"><span><b class="add">+${x.n(g.additions)}</b>${esc(x.t('mz.lines.added'))}</span><span><b class="del">−${x.n(g.deletions)}</b>${esc(x.t('mz.lines.deleted'))}</span></p></div>`);
};

const languages: DesignModule['screens']['languages'] = (x) => {
  const langs = x.s['code.languages'].slice(0, 5); const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
  const top = parts[0] as { name: string };
  const spines = parts.map((p, i) => `<div class="mz-spine mz-s${i}" style="--w:${p.pct};--i:${i}" aria-hidden="true"${dd(x, p.key)}><b>${i + 1}</b></div>`).join('');
  const legend = parts.map((p, i) => {
    const inner = `<sup>${i + 1}</sup><span class="ln" title="${esc(p.name)}">${esc(p.name)}</span><i></i><em>${x.d(p.pct)}&#160;%</em>`;
    return viewFor(x, p.key) ? `<li class="mz-s${i}"><button type="button" data-d="${esc(p.key)}">${inner}</button></li>` : `<li class="mz-s${i}"><span class="row">${inner}</span></li>`;
  }).join('');
  return A(`${kicker(x, 'mz.languages.k')}${headline([esc(x.t('mz.languages.l1')), em(esc(top.name))])}`)
    + V(`<div class="mz-shelf">${spines}</div>`)
    + B(`<ul class="mz-leg fi" style="--i:6" data-rove>${legend}</ul>${x.s['code.languagesEstimated'] ? `<p class="mz-est fi" style="--i:7">${esc(x.t('s.languages.estimated'))}</p>` : ''}`);
};

const repos: DesignModule['screens']['repos'] = (x) => {
  const r = x.s['code.repos'].slice(0, 5); const total = Math.max(1, x.s['volume.commits'], ...r.map((v) => v.commits));
  return A(`${kicker(x, 'mz.repos.k')}${headline([esc(x.t('mz.repos.title'))], 'h2')}<p class="mz-dek fi" style="--i:2">${esc(x.t('mz.repos.dek'))}</p>`)
    + V(`<ol class="mz-toc${r.some((v) => x.n(v.commits).length > 5) ? ' long' : ''}" data-rove>${r.map((v, i) => `<li class="fi" style="--i:${3 + i}"><button type="button" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}"><b>${x.n(v.commits)}</b><span class="nm" title="${esc(v.name)}">${soft(v.name)}</span><span class="sh">${esc(x.t('mz.repos.share', { v: x.d(Math.round((v.commits / total) * 1000) / 10) }))}</span></button></li>`).join('')}</ol>`);
};

const pipes: DesignModule['screens']['pipes'] = (x) => {
  const pct = Math.round(x.s['delivery.successPct'] as number); const n = x.s['delivery.pipelines'] as number; const fixed = x.s['delivery.fixed'] ?? 0;
  let edge = '';
  for (let i = 0; i < 48; i++) { const a = (i * Math.PI * 2) / 48; const r = i % 2 ? 94 : 99; edge += `${i ? 'L' : 'M'}${(100 + Math.cos(a) * r).toFixed(1)} ${(100 + Math.sin(a) * r).toFixed(1)}`; }
  let rule = '';
  for (let i = 0; i <= 50; i++) rule += `M${4 + i * 3.84} 14v${i % 5 === 0 ? 12 : 6}`;
  const total = esc(x.t('s.pipes.total', { n }));
  return V(`<div class="mz-seal"><svg class="mz-art" viewBox="0 0 200 200" aria-hidden="true"><path class="spot-line" d="${edge}Z"/><circle class="spot-line" cx="100" cy="100" r="86"/><circle class="spot-line" cx="100" cy="100" r="62"/><defs><path id="mz-ring" d="M100 100m-69 0a69 69 0 1 1 138 0a69 69 0 1 1-138 0"/></defs><text textLength="430" lengthAdjust="spacing"><textPath href="#mz-ring">${esc(x.t('mz.pipes.seal').toUpperCase())}</textPath></text></svg><p class="mz-pct"><span data-count="${pct}" data-suf=" %">${pct} %</span></p></div>`)
    + A(`${kicker(x, 'mz.pipes.k')}${headline([esc(x.t('mz.pipes.l1')), em(esc(x.t('mz.pipes.l2')))])}<p class="mz-dek fi" style="--i:3">${esc(x.t('mz.pipes.dek', { v: pct }))}</p>`)
    + B(`<svg class="mz-art mz-ruler fi" style="--i:4" viewBox="0 0 200 44" aria-hidden="true"><path class="line" d="M4 14h192"/><path class="thin" d="${rule}"/><path class="w-blue" d="M${(4 + pct * 1.92).toFixed(1)} 13l-5-10h10z"/><text x="4" y="40">0</text><text x="100" y="40" text-anchor="middle">50</text><text x="196" y="40" text-anchor="end">100</text></svg>
      <div class="mz-counts fi" style="--i:6">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes"><span>${total}</span></button>` : `<span>${total}</span>`}${fixed ? `<span>${esc(x.t('s.pipes.fixed', { n: fixed }))}</span>` : ''}</div>`);
};

/** Where each person sits in the group portrait, the closest first: front row beside you, then the second, then the back. */
const SEATS: [number, number, number][] = [[50, 168, 1.46], [152, 168, 1.46], [38, 112, 1.08], [163, 112, 1.08], [72, 80, 0.84], [130, 80, 0.84]];

const initials = (name: string): string => name.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase() || '?';

const net: DesignModule['screens']['net'] = (x) => {
  const people = collaborators(x);
  const figure = (p: { login: string; count: number; closeness: number }, i: number) => {
    const [cx, y, base] = SEATS[i] as [number, number, number]; const s = base * (0.84 + 0.2 * p.closeness);
    return `<g transform="translate(${cx} ${y}) scale(${s.toFixed(2)})"><g class="mz-sit" style="--i:${i}" aria-hidden="true"${dd(x, 'person:' + p.login)}>${bust(initials(p.login), 'w-mint', Math.max(9, 13 / s))}<circle class="num" cx="${i % 2 ? 11 : -11}" cy="-8" r="${Math.max(6, 7.4 / s).toFixed(1)}"/><text x="${i % 2 ? 11 : -11}" y="-8" font-size="${Math.max(8, 11 / s).toFixed(1)}">${i + 1}</text></g></g>`;
  };
  const back = people.map(figure).reverse().join('');
  const plate = `<svg class="mz-art mz-group" viewBox="0 0 200 172" role="img" aria-label="${esc(x.t('s.net.alt'))}">
    <path class="thin" d="M8 60h184M8 92h184"/>${back}<g transform="translate(101 170) scale(1.62)"><g class="mz-sit">${bust(initials(x.name), 'w-blue', 9)}</g></g><path class="bold" d="M2 170h196"/></svg>`;
  const caption = people.map((p, i) => `<li><button type="button" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}"><sup>${i + 1}</sup><span class="ln" title="${esc(p.login)}">${esc(p.login)}</span><em>${x.n(p.count)}</em></button></li>`).join('');
  return A(`${kicker(x, 'mz.net.k')}${headline([esc(x.t('mz.net.l1')), em(esc(x.t('mz.net.l2')))])}`)
    + V(plate)
    + B(`<p class="mz-caption fi" style="--i:5">${esc(x.t('mz.net.fig'))}</p><ol class="mz-who fi" style="--i:6" data-rove>${caption}</ol>`);
};

const reviews: DesignModule['screens']['reviews'] = (x) => {
  const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0;
  const unit = Math.max(1, Math.ceil(Math.max(g, r) / 10));
  const pile = (v: number, wash: string, side: string, key: string) => {
    const n = v > 0 ? Math.ceil(v / unit) : 0;
    return `<div class="mz-tray ${side}"${dd(x, 'reviews')}><p><b data-count="${v}">${x.n(v)}</b><span>${esc(x.t(key))}</span></p><div class="mz-pile">${Array.from({ length: n }, (_, i) => `<span style="--i:${i}">${envelope(wash)}</span>`).join('')}</div></div>`;
  };
  const first = x.s['collab.avgFirstReviewHours'];
  return A(`${kicker(x, 'mz.reviews.k')}${headline([esc(x.t(g >= r ? 's.reviews.more1' : 's.reviews.less1')), em(esc(x.t(g >= r ? 's.reviews.more2' : 's.reviews.less2')))])}`)
    + V(`<div class="mz-trays" data-rove>${pile(g, 'w-orange', 'given', 's.reviews.given')}${pile(r, 'w-mint', 'got', 's.reviews.received')}</div>`)
    + B(`${unit > 1 ? note(esc(x.t('mz.reviews.unit', { n: unit })), 5) : ''}${first !== null && first !== undefined ? `<div class="mz-mark fi" style="--i:6">${postmark()}<p>${esc(x.t('s.reviews.first'))} <b>${esc(x.t('u.hours', { v: x.d(first) }))}</b></p></div>` : ''}`);
};

/** Then and now as one double-sided chart: the first half grows to the left of the fold, the second to the right. */
const growth: DesignModule['screens']['growth'] = (x) => {
  const g = x.s.growth as NonNullable<Stats['growth']>;
  const heads = [x.t(g.until ? 's.growth.p1' : 's.growth.h1'), x.t(g.until ? 's.growth.p2' : 's.growth.h2')];
  const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
    if (a === null || b === null) return '';
    const max = Math.max(a, b, 1); const w = (v: number) => (v > 0 ? Math.max(1, (v / max) * 49) : 0);
    const delta = a ? Math.round(((b - a) / a) * 100) : b ? 100 : 0;
    const change = delta === 0 ? x.t('jx.same') : a ? `${delta > 0 ? '+' : '−'}${x.n(Math.abs(delta))} %` : x.t('mz.growth.new');
    return `<li class="fi" style="--i:${3 + i}"><button type="button" data-d="growth:${id}" aria-label="${esc(`${name}: ${x.d(a)}${unit} → ${x.d(b)}${unit}`)}"><span class="nm">${esc(name)}</span><em>${esc(change)}</em>
      <b class="mz-a">${x.d(a)}${esc(unit)}</b><svg class="mz-art" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="old" x="${(50 - w(a)).toFixed(1)}" y="1" width="${w(a).toFixed(1)}" height="8"/><rect class="new" x="50" y="1" width="${w(b).toFixed(1)}" height="8"/><path class="fold" d="M50-1v12"/></svg><b class="mz-b">${x.d(b)}${esc(unit)}</b></button></li>`;
  };
  return A(`${kicker(x, 'mz.growth.k')}${headline([esc(x.t('s.growth.l1')), em(esc(x.t('s.growth.l2')))])}`)
    + V(`<div class="mz-before-after"><p class="mz-halves fi" style="--i:2"><span>${esc(heads[0] as string)}</span><span>${esc(heads[1] as string)}</span></p><ul class="mz-slopes" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul></div>`)
    + B(g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 7) : '');
};

const badges: DesignModule['screens']['badges'] = (x) => {
  const { earned, locked, cells } = badgeCells(x);
  return A(`${kicker(x, 'mz.badges.k')}${headline([`${esc(x.t('s.badges.l1'))} ${em(esc(x.t('s.badges.l2', { n: earned })))}`])}`)
    + V(`<div class="badges mz-stamps" data-rove data-size="${badgeSize(cells.length)}" data-cols="${Math.min(8, Math.max(6, Math.ceil(cells.length / 3)))}">${cells.join('')}</div>`)
    + B(note(esc(x.t(locked ? 's.badges.grey' : 's.badges.all')), 8));
};

/** The year as a lithograph: a ridge for every month, and in it a crest for every day with work. */
const print: DesignModule['screens']['print'] = (x) => {
  const all = months(x); const peak = Math.max(1, ...all.flatMap((m) => m.days.map((d) => d.n))); const bz = x.s['calendar.busiest'];
  const gap = 19; const top = 30;
  // A long period opens as a double page: half of the months on each.
  const half = all.length > 6 ? Math.ceil(all.length / 2) : all.length;
  let mark = '';
  const ridges = all.map((m, i) => {
    const base = top + (i % half) * gap;
    const pts: [number, number][] = m.days.map((d, k) => [30 + (k * 166) / 30, base - (d.n ? 2 + Math.sqrt(d.n / peak) * 24 : 0)]);
    let d = `M26 ${base}L${(pts[0] as number[])[0]!.toFixed(1)} ${(pts[0] as number[])[1]!.toFixed(1)}`;
    for (let k = 1; k < pts.length; k++) { const [px, py] = pts[k - 1] as [number, number]; const [qx, qy] = pts[k] as [number, number]; const mx = (px + qx) / 2; d += `C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${qy.toFixed(1)} ${qx.toFixed(1)} ${qy.toFixed(1)}`; }
    d += `L200 ${base}`;
    const at = bz ? m.days.findIndex((day) => day.key === bz.date) : -1;
    if (at >= 0) { const [mx, my] = pts[at] as [number, number]; mark = `<circle class="w-blue" cx="${mx.toFixed(1)}" cy="${(my - 2.6).toFixed(1)}" r="2.4"/>`; }
    const attrs = m.total > 0 && viewFor(x, `month:${m.ym}`) ? ` role="button" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${x.t('u.commits', { n: m.total })}`)}" data-d="month:${m.ym}"` : '';
    return `<g class="mz-ridge${at >= 0 ? ' best' : ''}" style="--i:${i}"${attrs}><path class="paper" d="${d}V${base + 6}H26Z"/><path class="line" d="${d}"/><text x="0" y="${base}">${esc(monthName(x.locale, m.ym).replace('.', '').toUpperCase())}</text></g>`;
  });
  const page = (from: number): string => `<svg class="mz-art mz-ridges" viewBox="0 0 200 ${top + gap * (half - 1) + 8}">${ridges.slice(from, from + half).join('')}${all.slice(from, from + half).some((m) => m.days.some((d) => d.key === bz?.date)) ? mark : ''}</svg>`;
  return A(`${kicker(x, 'mz.print.k')}${headline([esc(x.t('mz.print.l1')), em(esc(x.t('mz.print.l2')))])}`)
    + V(`<figure class="mz-plate" data-rove role="group" aria-label="${esc(x.t('s.print.alt'))}">${page(0)}${all.length > half ? page(half) : ''}</figure>`)
    + B(note(`${esc(x.t('s.print.foot'))}${bz ? ` <span class="mz-key"><i></i>${esc(x.t('s.calendar.busiest'))} ${esc(dayLabel(x.locale, bz.date))}</span>` : ''}`, 6));
};

const archetype: DesignModule['screens']['archetype'] = (x) => {
  const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>; const name = label(x, 'archetype.' + a.id, a.id);
  const mod = x.b.profile.modifier ? label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '';
  const frame = `<svg class="mz-art mz-frame" viewBox="0 0 160 190" aria-hidden="true"><ellipse class="w-mint" cx="80" cy="95" rx="70" ry="85"/><ellipse class="line" cx="80" cy="95" rx="70" ry="85"/><ellipse class="thin" cx="80" cy="95" rx="76" ry="91"/>${hatchCircle(80, 122, 52, 4, 0.55)}<path class="w-blue" d="M80 0l5 4-5 4-5-4zM80 182l5 4-5 4-5-4z"/></svg>`;
  return A(`${kicker(x, 'mz.archetype.k')}<p class="mz-lead fi">${esc(x.t('s.archetype.you'))}</p><p class="arch">${esc(name)}</p>${mod ? `<p class="mz-mod fi" style="--i:2">${esc(mod)}</p>` : ''}`)
    + V(`<div class="mz-portrait">${frame}<button type="button" class="fig" aria-label="${esc(name)}">${figureSvg(a.id, a.emblem)}</button></div>`)
    + B(`<ul class="mz-traits" data-rove>${traits(x.s).map((tr, i) => `<li class="fi" style="--i:${4 + i}"><button type="button" data-d="trait:${tr[0]}" aria-label="${esc(`${x.t('trait.' + tr[0])}: ${tr[1]}`)}"><span class="nm">${esc(x.t('trait.' + tr[0]))}</span><span class="dots" aria-hidden="true">${Array.from({ length: 10 }, (_, k) => `<i${k < Math.round(tr[1] / 10) ? ' class="on"' : ''}></i>`).join('')}</span><b>${tr[1]}</b></button></li>`).join('')}</ul>`);
};

const share: DesignModule['screens']['share'] = (x) => {
  const a = x.b.profile.archetype; const name = a ? label(x, 'archetype.' + a.id, a.id) + (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '') : '';
  const entry = (k: string, v: string, i: number) => `<div class="fi" style="--i:${i}"><dt>${esc(x.t(k))}</dt><dd>${v}</dd></div>`;
  return A(`${kicker(x, 'mz.share.k')}${headline([esc(x.t('s.share.l1')), em(esc(x.t('s.share.l2')))])}`)
    + V(`<div class="mz-colophon">${fleuron()}<dl>${entry('s.share.commits', x.n(x.s['volume.commits']), 3)}${entry('s.share.days', x.n(x.s['volume.activeDays']), 4)}${name ? entry('s.share.arch', `<em>${esc(name)}</em>`, 5) : ''}</dl>${fleuron()}</div>`)
    + B(`<div class="mz-sign fi" style="--i:6"><p class="mz-end">${esc(x.t('mz.share.end'))}</p><p><b title="${esc(x.name)}">${soft(x.name)}</b><span>${esc(x.t('mz.open.name'))} · ${esc(x.b.period.label)}</span></p></div>`);
};

const screens: DesignModule['screens'] = { open, words, commits, calendar, streak, lines, clock, chrono, biggest, languages, repos, pipes, net, reviews, growth, badges, print, archetype, share };
export default screens;
