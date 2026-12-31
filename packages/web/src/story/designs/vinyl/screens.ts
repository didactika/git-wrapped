/** Vinyl: the year as a record and its world. Every screen is an object of that world, drawn its own way. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import { breakParts, esc, icon } from '../../util';
import { A, V, B, dd, more, chronoKind, collaborators, traits, lockedBadges, badgeName, addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor, archetypeArt, badgeArt } from '../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { tapVars } from '../../screens';
import type { Ctx } from '../../ctx';
import { arc, disc, pick, polar, rainbow, reel, sleeveArt } from './art';

/** The label over a screen: which piece of the record it is. */
const tag = (text: string): string => `<p class="vn-tag fi"><i aria-hidden="true"></i><span>${esc(text)}</span></p>`;
const say = (html: string, i = 1): string => `<h4 class="vn-say fi" style="--i:${i}">${html}</h4>`;
const note = (html: string, i = 7): string => `<p class="vn-note fi" style="--i:${i}">${html}</p>`;
const chip = (text: string): string => `<span class="vn-chip">${esc(text)}</span>`;
const hi = (html: string): string => `<span class="vn-hi">${html}</span>`;
/** A long name that may break after a separator. */
const breakable = (name: string): string => breakParts(name).map(esc).join('<wbr>');
/** A large figure in layered lettering; `--len` lets it shrink when it is long. */
const figure = (text: string, cls = ''): string => `<span class="vn-fig ${cls}" style="--len:${Math.max(3, [...text].length)}">${esc(text)}</span>`;
const commitsOn = (x: Ctx, day: string): number => x.s['calendar.days'][day] ?? 0;
const dayName = (x: Ctx, day: string, v: number): string => esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: v })}`);
/** A button when the detail exists, else the same piece without it. */
const piece = (x: Ctx, key: string, cls: string, style: string, name: string, inner: string): string => (viewFor(x, key)
  ? `<button type="button" class="${cls}" style="${style}" data-d="${esc(key)}" aria-label="${esc(name)}">${inner}</button>`
  : `<div class="${cls}" style="${style}">${inner}</div>`);

/** The sleeve, with the record coming out of it. */
function open(x: Ctx): string {
  return A(`${tag(x.t('s.open.k', { name: x.name }))}<h4 class="vn-title fi" style="--i:1"><span>${esc(x.t('vn.open.l1'))}</span> ${hi(esc(x.t('vn.open.l2')))}</h4>`)
    + V(`<div class="vn-cover">${disc('out')}<div class="vn-sleeve">${sleeveArt()}<p class="vn-sname" title="${esc(x.name)}">${esc(x.name)}</p><p class="vn-syear">${esc(x.b.period.label)}</p></div></div>`)
    + B(`<p class="vn-start fi" data-more style="--i:5"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`);
}

/** A crate with a stack of records seen by their spines: the thicker the spine, the larger the share. */
function languages(x: Ctx): string {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
  const most = Math.max(1, ...parts.map((p) => p.pct));
  const spines = parts.map((p, i) => piece(x, p.key, `vn-spine c${i % 6}`, `--k:${(p.pct / most).toFixed(3)};--i:${i}`, `${p.name} · ${x.d(p.pct)} %`,
    `<span class="vn-sp-name" title="${esc(p.name)}">${esc(p.name)}</span><span class="vn-sp-pct">${x.d(p.pct)}&#160;%</span>`)).join('');
  return A(`${tag(x.t('s.languages.k'))}${say(`${esc(x.t('vn.lang.say'))} ${hi(breakable(langs[0]!.name))}`)}`)
    + V(`<div class="vn-crate" data-n="${parts.length}"><div class="vn-stack" data-rove>${spines}</div><div class="vn-wood" aria-hidden="true"><i></i></div></div>`)
    + B(x.s['code.languagesEstimated'] ? note(esc(x.t('s.languages.estimated'))) : '');
}

/** The back of the sleeve: the tracklist, the repositories as songs of two sides. */
function repos(x: Ctx): string {
  const list = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...list.map((r) => r.commits));
  const split = Math.ceil(list.length / 2);
  const track = (r: (typeof list)[number], i: number, side: string, no: number) => piece(x, `repo:${r.name}`, 'vn-track', `--k:${(r.commits / max).toFixed(3)};--i:${i}`, `${r.name} · ${x.t('u.commits', { n: r.commits })}`,
    `<span class="vn-no" aria-hidden="true">${side}${no}</span><span class="vn-tname" title="${esc(r.name)}">${esc(r.name)}</span><span class="vn-dur">${x.n(r.commits)}</span><span class="vn-len" aria-hidden="true"><i></i></span>`);
  const side = (from: number, to: number, letter: string) => (to > from ? `<div class="vn-side"><p class="vn-sidek"><span>${esc(x.t('vn.side', { s: letter }))}</span><span>${esc(x.t('u.commitsWord'))}</span></p>${list.slice(from, to).map((r, i) => track(r, from + i, letter, i + 1)).join('')}</div>` : '');
  return A(`${tag(x.t('vn.repos.k'))}${say(esc(x.t(list.length === 1 ? 'vn.repos.one' : 'vn.repos.say')))}`)
    + V(`<div class="vn-back" data-rove>${side(0, split, 'A')}${side(split, list.length, 'B')}</div>`);
}

/** The setlist taped to the floor of the stage: the word said most opens it. */
function words(x: Ctx): string {
  const list = x.s['text.words']; const top = list[0]!;
  const song = (w: (typeof list)[number], i: number) => `<button type="button" class="vn-song${i ? ([...w.word].length > 11 ? ' wide' : '') : ' first'}" style="--i:${i};--len:${Math.max(4, [...w.word].length)}" data-d="word:${esc(w.word)}" aria-label="${esc(`${w.word} · ${x.t('s.words.times', { n: w.count })}`)}"><span class="vn-sw${i ? ' fit1' : ''}" title="${esc(w.word)}">${esc(w.word)}</span><small>${x.n(w.count)}</small></button>`;
  return A(`${tag(x.t('vn.words.k'))}${say(esc(x.t('vn.words.say')))}`)
    + V(`<div class="vn-paper"><i class="vn-tape a" aria-hidden="true"></i><i class="vn-tape b" aria-hidden="true"></i><p class="vn-paperk">${esc(x.t('vn.words.list'))}</p><div class="vn-songs" data-rove>${list.slice(0, 12).map(song).join('')}</div></div>`)
    + B(note(`<b>${breakable(top.word)}</b>: ${esc(x.t(top.count === 1 ? 'vn.words.once' : 'vn.words.times', { n: top.count }))}`));
}

/** The year as a sound wave: a bar for each day, as tall as what was done in it. */
function calendar(x: Ctx): string {
  const days = x.s['calendar.days']; const max = Math.max(1, ...Object.values(days)); const bz = x.s['calendar.busiest'];
  const months = periodMonths(x.b).map((ym, m) => {
    const [y, mm] = ym.split('-').map(Number) as [number, number];
    const last = new Date(Date.UTC(y, mm, 0)).getUTCDate(); let total = 0; let bars = '';
    for (let k = 1; k <= last; k++) {
      const key = `${ym}-${String(k).padStart(2, '0')}`; const c = days[key] ?? 0; total += c;
      bars += c > 0
        ? `<button type="button" class="vn-bar${bz?.date === key ? ' top' : ''}" style="--h:${(0.14 + 0.86 * Math.sqrt(c / max)).toFixed(3)}" data-d="day:${key}" aria-label="${dayName(x, key, c)}"></button>`
        : '<i class="vn-bar none"></i>';
    }
    const name = esc(monthName(x.locale, ym));
    const head = total > 0 ? `<button type="button" class="vn-mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${x.t('u.commits', { n: total })}`)}">${name}</button>` : `<span class="vn-mn">${name}</span>`;
    return `<div class="vn-month" style="--i:${m}"><div class="vn-wave">${bars}</div>${head}</div>`;
  }).join('');
  return A(`${tag(x.t('vn.cal.k'))}${say(esc(x.t('s.calendar.say')))}`)
    + V(`<div class="vn-waves" data-rove>${months}</div>`)
    + B(note(`${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}${bz ? `<br>${esc(x.t('s.calendar.busiest'))} <b class="vn-hi">${esc(dayLabel(x.locale, bz.date))} · ${esc(x.t('u.commits', { n: bz.commits }))}</b>` : ''}`, 8));
}

/** Open reels: the tape between them has a mark for each day of the run. */
function streak(x: Ctx): string {
  const n = x.s['streak.longest']; const { first, before } = streakDots(n); const start = x.s['streak.start'];
  let cells = '';
  for (let i = first; i <= n; i++) {
    const day = start ? addDays(start, i - 1) : ''; const v = day ? commitsOn(x, day) : 0;
    const cls = `vn-frame${i === n ? ' now' : ''}`; const inner = `<span>${x.n(i)}</span>`;
    cells += v > 0 ? `<button type="button" class="${cls}" style="--i:${i - first}" data-d="day:${day}" aria-label="${dayName(x, day, v)}">${inner}</button>` : `<i class="${cls}" style="--i:${i - first}">${inner}</i>`;
  }
  const range = start && x.s['streak.end'] ? `${dayLabel(x.locale, start)} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
  return A(`${tag(x.t('vn.streak.k'))}<div class="vn-score fi" style="--i:1">${figure(x.n(n))}<p class="vn-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>`)
    + V(`<div class="vn-deck"><div class="vn-reels" aria-hidden="true">${reel(0.25)}<span></span>${reel(0.85)}<svg class="vn-path" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M10 31L32 37H68L87 35"/></svg><i class="vn-head"></i></div><div class="vn-strip" data-rove>${cells}</div></div>`)
    + B(`${before ? note(esc(x.t('s.streak.before', { n: before })), 6) : ''}${range ? note(chip(range), 7) : ''}${more(x, 'streak', 8)}`);
}

/** A spectrum of the day: a column of lamps for each hour, in two banks of twelve. */
function clock(x: Ctx): string {
  const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour']; const STEPS = 9;
  const column = (v: number, i: number) => {
    const lit = v > 0 ? Math.max(1, Math.round((v / max) * STEPS)) : 0;
    const inner = `<span class="vn-lamps" aria-hidden="true">${Array.from({ length: STEPS }, (_, k) => `<i${STEPS - k <= lit ? ' class="on"' : ''}></i>`).join('')}</span><span class="vn-hh">${String(i).padStart(2, '0')}</span>`;
    const cls = `vn-col${i === peak ? ' pk' : ''}`;
    return v > 0 ? `<button type="button" class="${cls}" style="--i:${i}" data-d="hour:${i}" aria-label="${String(i).padStart(2, '0')}:00 · ${esc(x.t('u.commits', { n: v }))}">${inner}</button>` : `<i class="${cls}" style="--i:${i}">${inner}</i>`;
  };
  const bank = (from: number) => `<div class="vn-bank">${h.slice(from, from + 12).map((v, i) => column(v, from + i)).join('')}</div>`;
  return A(`${tag(x.t('vn.clock.k'))}${say(esc(x.t('s.clock.l1')))}<div class="vn-score fi" style="--i:2">${figure(`${peak}:00`)}</div>`)
    + V(`<div class="vn-receiver"><div class="vn-window" data-rove>${bank(0)}${bank(12)}</div><div class="vn-knobs" aria-hidden="true"><i></i><i></i><b></b><i></i><i></i></div></div>`)
    + B(note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))));
}

/** A meter with a needle, from the early morning to the night. */
function chrono(x: Ctx): string {
  const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
  const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
  const ticks = Array.from({ length: 19 }, (_, i) => {
    const a = -90 + i * 10; const [x1, y1] = polar(100, 100, i % 3 ? 76 : 72, a); const [x2, y2] = polar(100, 100, 82, a);
    return `<path class="tick${a >= 40 ? ' red' : ''}" d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
  }).join('');
  const meter = `<svg class="gauge vn-meter" viewBox="0 0 200 118" data-drag="chrono" role="img" aria-label="${esc(x.t('s.chrono.alt'))}"><path class="scale" d="${arc(100, 100, 82, -90, 40)}"/><path class="scale red" d="${arc(100, 100, 82, 40, 90)}"/>${ticks}<text x="100" y="52" text-anchor="middle">VU</text><text x="4" y="115">${esc(x.t('s.chrono.endLark'))}</text><text x="196" y="115" text-anchor="end">${esc(x.t('s.chrono.endOwl'))}</text><g class="needle" data-angle="${angle}" style="--a:${angle}deg"><path d="M98.6 100L99.6 26H100.4L101.4 100Z"/></g><circle class="pin" cx="100" cy="100" r="8"/></svg>`;
  return A(`${tag(x.t('vn.chrono.k'))}${say(`${esc(x.t('s.chrono.l1'))} ${hi(esc(x.t(`s.chrono.${kind}`)))}`)}`)
    + V(`<div class="vn-vu"><div class="vn-glass">${meter}</div><p class="ro vn-ro">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p></div>`)
    + B(`<div class="vn-labels fi" style="--i:7"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`);
}

/** A cassette for each month: the more was done, the more tape is wound on its left spool. */
function commits(x: Ctx): string {
  const total = x.s['volume.commits'];
  const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = months.map((m) => by.get(m) ?? 0); const max = Math.max(1, ...vals);
  const tapes = months.map((m, i) => {
    const v = vals[i]!; const name = esc(monthName(x.locale, m)); const r = v > 0 ? 6 + 8 * Math.sqrt(v / max) : 0;
    const inner = `<span class="vn-clabel"><span>${name}</span><b>${x.n(v)}</b></span><svg class="vn-spools" viewBox="0 0 60 30" aria-hidden="true"><rect class="win" x="1" y="1" width="58" height="28" rx="14"/>${r ? `<circle class="wound" cx="15" cy="15" r="${r.toFixed(1)}"/>` : ''}<circle class="wound" cx="45" cy="15" r="7"/><circle class="hub" cx="15" cy="15" r="4.5"/><circle class="hub" cx="45" cy="15" r="4.5"/></svg>`;
    const cls = `vn-cass c${i % 4}${v === max && v > 0 ? ' pk' : ''}${v ? '' : ' none'}`;
    return v > 0 ? `<button type="button" class="${cls}" style="--i:${i}" data-d="month:${m}" aria-label="${name} · ${esc(x.t('u.commits', { n: v }))}">${inner}</button>` : `<i class="${cls}" style="--i:${i}">${inner}</i>`;
  }).join('');
  return A(`${tag(x.t('vn.commits.k'))}${say(esc(x.t('vn.commits.say')), 0)}<div class="vn-score"><div class="vn-replay" data-replay><span class="vn-fig" style="--len:${Math.max(3, x.n(total).length)}" data-count="${total}">${x.n(total)}</span></div><p class="vn-unit">${esc(x.t(total === 1 ? 'vn.commit' : 'u.commitsWord'))}</p></div>`)
    + V(`<div class="vn-tapes" data-rove>${tapes}</div>`)
    + B(`<p class="vn-chips fi" style="--i:7">${x.s['volume.perDay'] > 0 ? chip(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) })) : ''}${chip(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</p>${more(x, 'commits', 8)}`);
}

/** A gatefold: what was added on one side and what was deleted on the other; the bend on each leaf has an area in proportion. */
function lines(x: Ctx): string {
  const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const max = Math.max(1, a, d); const net = x.s['volume.net'];
  const leaf = (cls: string, side: string, name: string, figureText: string, v: number) => `<div class="vn-leaf ${cls}"><p class="vn-leafk">${esc(x.t('vn.side', { s: side }))}<span>${esc(name)}</span></p>${figure(figureText, 'vn-leafn')}${rainbow(cls === 'up' ? 100 : 0, v > 0 ? Math.max(0.16, Math.sqrt(v / max)) : 0)}</div>`;
  return A(`${tag(x.t('vn.lines.k'))}${say(esc(x.t('s.lines.say')), 0)}`)
    + V(`<div class="vn-gate">${leaf('up', 'A', x.t('s.lines.added'), a > 0 ? `+${x.n(a)}` : x.n(a), a)}${leaf('down', 'B', x.t('s.lines.deleted'), d > 0 ? `−${x.n(d)}` : x.n(d), d)}</div>`)
    + B(`${note(`${esc(x.t('s.lines.net'))} <b class="vn-hi">${net > 0 ? '+' : net < 0 ? '−' : ''}${x.n(Math.abs(net))}</b>`)}${more(x, 'lines', 8)}`);
}

/** The ticket of the big night: the biggest commit. */
function biggest(x: Ctx): string {
  const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
  const inner = `<span class="vn-main"><span class="vn-admit">${esc(x.t('vn.big.admit'))}</span><span class="vn-msg" title="${esc(g.message)}">${esc(g.message)}</span><span class="vn-meta"><span>${breakable(g.repo)}</span><span>${esc(dayLabel(x.locale, g.date))}</span><span>${esc(g.sha)}</span></span></span><span class="vn-stub"><span class="add">${figure(`+${x.n(g.additions)}`, 'vn-mid')}<small>${esc(x.t('s.lines.added'))}</small></span><span class="del">${figure(`−${x.n(g.deletions)}`, 'vn-mid')}<small>${esc(x.t('s.lines.deleted'))}</small></span><span class="files">${figure(x.n(g.files), 'vn-mid')}<small>${esc(x.t(g.files === 1 ? 'vn.file' : 'u.files'))}</small></span></span>`;
  return A(`${tag(x.t('vn.big.k'))}${say(esc(x.t('vn.big.say')), 0)}`)
    + V(viewFor(x, 'commit:biggest') ? `<button type="button" class="vn-ticket" data-d="commit:biggest">${inner}</button>` : `<div class="vn-ticket">${inner}</div>`);
}

/** The volume of the amplifier, turned up to the share of pipelines that came out green. */
function pipes(x: Ctx): string {
  const pct = x.s['delivery.successPct'] as number; const LEDS = 21;
  const lit = Math.round((pct / 100) * (LEDS - 1));
  const dots = Array.from({ length: LEDS }, (_, i) => {
    const [cx, cy] = polar(100, 100, 88, -135 + (i * 270) / (LEDS - 1));
    return `<circle class="led${i <= lit && pct > 0 ? ' on' : ''}" style="--i:${i}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6"/>`;
  }).join('');
  const turn = -135 + pct * 2.7;
  const grip = Array.from({ length: 36 }, (_, i) => { const [x1, y1] = polar(100, 100, 62, i * 10); const [x2, y2] = polar(100, 100, 69, i * 10); return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`; }).join('');
  const total = x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number });
  return A(`${tag(x.t('vn.pipes.k'))}<div class="vn-score fi" style="--i:1">${figure(`${Math.round(pct)} %`)}</div>${say(esc(x.t('s.pipes.say')), 2)}`)
    + V(`<svg class="vn-amp" viewBox="0 0 200 190" aria-hidden="true">${dots}<circle class="skirt" cx="100" cy="100" r="70"/><path class="grip" d="${grip}"/><circle class="knob" cx="100" cy="100" r="54"/><g transform="translate(100 100) rotate(${turn.toFixed(1)})"><g class="vn-pointer"><rect x="-5" y="-50" width="10" height="30" rx="5"/></g></g><text x="30" y="184">0</text><text x="170" y="184" text-anchor="end">100</text></svg>`)
    + B(`<p class="vn-chips fi" style="--i:8">${viewFor(x, 'pipes') ? '' : chip(total)}${x.s['delivery.fixed'] ? chip(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] })) : ''}</p>${viewFor(x, 'pipes') ? `<button type="button" class="dtl fi" data-more style="--i:9" data-d="pipes"><span>${esc(total)}</span></button>` : ''}`);
}

/**
 * The mixing desk: your channel and, beside it, one for each person. The more is shared, the higher their fader and the nearer
 * their channel.
 */
function net(x: Ctx): string {
  const people = collaborators(x);
  const channels = people.map((p, i) => `<i class="vn-gap" style="--f:${(1 - p.closeness).toFixed(3)}" aria-hidden="true"></i>${piece(x, `person:${p.login}`, 'vn-ch', `--c:${p.closeness.toFixed(3)};--i:${i}`, `${p.login} · ${x.t('u.interactions', { n: p.count })}`,
    `<span class="vn-count" aria-hidden="true">${x.n(p.count)}</span><span class="vn-slot" aria-hidden="true"><span class="vn-travel"><i class="vn-level"></i><i class="vn-cap"></i></span></span><span class="vn-strip-name" title="${esc(p.login)}"><span>${esc(p.login)}</span></span>`)}`).join('');
  const me = `<div class="vn-ch me"><span class="vn-knob" aria-hidden="true"></span><span class="vn-knob" aria-hidden="true"></span><span class="vn-lampme" aria-hidden="true"></span><span class="vn-strip-name"><span>${esc(x.t('s.net.me'))}</span></span></div>`;
  const closest = people.slice(0, 2).map((p) => `<b class="vn-hi">${breakable(p.login)}</b>`).join(` ${esc(x.t('u.and'))} `);
  return A(`${tag(x.t('vn.net.k'))}${say(esc(x.t('s.net.say')), 0)}`)
    + V(`<div class="vn-desk" role="group" aria-label="${esc(x.t('s.net.alt'))}" data-rove>${me}${channels}</div>`)
    + B(closest ? note(`${esc(x.t('s.net.closest'))} ${closest}. ${esc(x.t('vn.net.how'))}`, 8) : '');
}

/** Two speakers, left and right: what was given and what was received, each cone as large as its number. */
function reviews(x: Ctx): string {
  const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0;
  const max = Math.max(1, g, r); const first = x.s['collab.avgFirstReviewHours'];
  // The cabinet: a tweeter and the cone that follows the number; the tower of a tall phone has a second, passive one below.
  const cabinet = (kind: 'std' | 'tower') => `<svg class="vn-cab ${kind}" viewBox="0 0 100 ${kind === 'std' ? 130 : 230}" aria-hidden="true"><rect class="wood" x="2" y="2" width="96" height="${kind === 'std' ? 126 : 226}" rx="8"/><rect class="cloth" x="10" y="10" width="80" height="${kind === 'std' ? 110 : 210}" rx="4"/><circle class="tweet" cx="50" cy="28" r="9"/><g transform="translate(50 80)"><g class="vn-cone"><circle class="rim" r="36"/><circle class="cone" r="28"/><circle class="dome" r="11"/></g></g>${kind === 'std' ? '' : '<g transform="translate(50 170)"><circle class="rim" r="36"/><circle class="cone" r="28"/><circle class="dome" r="11"/></g>'}</svg>`;
  const box = (cls: string, v: number, name: string) => piece(x, 'reviews', `vn-speaker ${cls}`, `--k:${Math.sqrt(v / max).toFixed(3)}`, `${x.n(v)} ${name}`,
    `${figure(x.n(v), 'vn-mid')}<span class="vn-lbl">${esc(name)}</span>${cabinet('std')}${cabinet('tower')}`);
  const head = g === r ? 'vn.reviews.even' : g > r ? 'vn.reviews.gave' : 'vn.reviews.got';
  return A(`${tag(x.t('vn.reviews.k'))}${say(esc(x.t(head)), 0)}`)
    + V(`<div class="vn-stereo">${box('left', g, x.t('s.reviews.given'))}${box('right', r, x.t('s.reviews.received'))}</div>`)
    + B(first !== null ? note(`${esc(x.t('s.reviews.first'))} <b class="vn-hi">${esc(x.t('u.hours', { v: x.d(first as number) }))}</b>`, 8) : '');
}

/** Side A and side B: each half of the period on the label of one side. */
function growth(x: Ctx): string {
  const g = x.s.growth as NonNullable<Stats['growth']>;
  const change = (a: number, b: number, unit: string): string => {
    const delta = a ? Math.round(((b - a) / a) * 100) : 0;
    // From nothing there is no percentage: the difference itself is shown.
    return a === b || (a && !delta) ? x.t('jx.same') : `${b > a ? '▲' : '▼'} ${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
  };
  const halves = [g.until ? 's.growth.p1' : 's.growth.h1', g.until ? 's.growth.p2' : 's.growth.h2'];
  const face = (side: string, i: number, v: number) => `<div class="vn-face s${i}"><span class="vn-facek">${esc(x.t('vn.side', { s: side }))}</span>${figure(x.n(v), 'vn-mid')}<span class="vn-faceh">${esc(x.t(halves[i]!))}</span></div>`;
  const discs = `${face('A', 0, g.first.commits)}${face('B', 1, g.second.commits)}<p class="vn-between"><span>${esc(x.t('s.growth.commits'))}</span><b>${esc(change(g.first.commits, g.second.commits, ''))}</b></p>`;
  const row = (id: string, name: string, a: number | null, b: number | null, unit: string) => (a === null || b === null ? ''
    : piece(x, `growth:${id}`, 'vn-row', '', `${name}: ${x.d(a)}${unit} → ${x.d(b)}${unit}`, `<span class="vn-va">${x.d(a)}${esc(unit)}</span><span class="vn-vn"><span>${esc(name)}</span><b>${esc(change(a, b, unit))}</b></span><span class="vn-vb">${x.d(b)}${esc(unit)}</span>`));
  return A(`${tag(x.t('vn.growth.k'))}${say(esc(x.t('vn.growth.say')), 0)}`)
    + V(`<div class="vn-single" data-rove>${piece(x, 'growth:commits', 'vn-faces', '', `${x.t('s.growth.commits')}: ${x.n(g.first.commits)} → ${x.n(g.second.commits)}`, discs)}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h')}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</div>`)
    + B(g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 8) : '');
}

/** The collection of picks: one for each badge, the ones still to earn in grey. */
function badges(x: Ctx): string {
  const earned = x.b.profile.badges; const locked = lockedBadges(x); const all = earned.length + locked.length;
  const size = all <= 8 ? 's' : all <= 18 ? 'm' : all <= 28 ? 'l' : 'xl';
  const cell = (e: EarnedBadge | LockedBadge, name: string, lock: boolean, i: number) => {
    const m = badgeArt(x, e, name, lock);
    // A shape of its own takes the place of the pick.
    return `<button type="button" class="vn-bd${lock ? ' lock' : ''} c${i % 5}" style="--i:${i}" data-d="badge:${esc(e.id)}" title="${esc(name)}"><span class="vn-plectrum${m.cls}"${m.attr}>${m.cls.includes(' mdl') ? '' : pick}${m.inner}</span><span class="vn-bdn">${esc(name)}</span></button>`;
  };
  const cells = [
    ...earned.map((e, i) => cell(e, label(x, 'badge.' + e.id, e.id), false, i)),
    ...locked.map((e, i) => cell(e, badgeName(x, e), true, earned.length + i)),
  ].join('');
  return A(`${tag(x.t('vn.badges.k'))}${say(esc(x.t(earned.length > 1 ? 'vn.badges.say' : earned.length ? 'vn.badges.one' : 'vn.badges.none', { n: earned.length })), 0)}`)
    + V(`<div class="vn-picks" data-size="${size}" data-rove>${cells}</div>`)
    + B(note(esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all')), 9));
}

/** The record of the year on the turntable: one groove in a spiral, a stretch of it for each day, and the needle on the busiest. */
function print(x: Ctx): string {
  const days: string[] = [];
  for (let d = x.b.period.start.slice(0, 10); d <= x.b.period.end.slice(0, 10) && days.length < 366; d = addDays(d, 1)) days.push(d);
  const map = x.s['calendar.days']; const max = Math.max(1, ...Object.values(map)); const bz = x.s['calendar.busiest']?.date;
  const TURNS = 5; const OUT = 92; const IN = 42; const n = Math.max(1, days.length); const step = (TURNS * 360) / n;
  const at = (k: number): [number, number] => [OUT - ((OUT - IN) * k) / n, k * step];
  let quiet = ''; let marks = ''; let needle: [number, number] = polar(100, 100, (OUT + IN) / 2, 60);
  days.forEach((day, i) => {
    const [r, a] = at(i); const d = arc(100, 100, r, a, a + Math.max(1, step - 0.9)); const v = map[day] ?? 0;
    if (day === bz) needle = polar(100, 100, r, a + step / 2);
    if (v === 0) { quiet += d; return; }
    marks += `<path class="vn-day${day === bz ? ' top' : ''}" d="${d}" stroke-width="${(1.6 + 4.6 * Math.sqrt(v / max)).toFixed(1)}" data-d="day:${day}" aria-label="${dayName(x, day, v)}"/>`;
  });
  const [nx, ny] = needle; const pivot: [number, number] = [202, 18];
  const elbow: [number, number] = [(pivot[0] + nx) / 2 + 14, (pivot[1] + ny) / 2 + 6];
  const table = `<svg class="vn-table" viewBox="0 0 224 208" role="group" aria-label="${esc(x.t('s.print.alt'))}" data-rove><rect class="plinth" x="-6" y="-6" width="236" height="220" rx="14"/><circle class="platter" cx="100" cy="102" r="100"/><g transform="translate(0 2)"><circle class="wax" cx="100" cy="100" r="97"/><g class="vn-record"><path class="quiet" d="${quiet}"/>${marks}</g><circle class="label" cx="100" cy="100" r="34"/><path class="half" d="M66 100a34 34 0 0 0 68 0z"/><text x="100" y="90" text-anchor="middle">${esc(x.b.period.label)}</text><circle class="hole" cx="100" cy="100" r="3.5"/></g><g class="vn-arm" aria-hidden="true"><path class="rod" d="M${pivot[0]} ${pivot[1]}Q${elbow[0].toFixed(1)} ${elbow[1].toFixed(1)} ${nx.toFixed(1)} ${(ny + 2).toFixed(1)}"/><circle class="base" cx="${pivot[0]}" cy="${pivot[1]}" r="14"/><circle class="pivot" cx="${pivot[0]}" cy="${pivot[1]}" r="6"/><circle class="stylus" cx="${nx.toFixed(1)}" cy="${(ny + 2).toFixed(1)}" r="5"/></g><g aria-hidden="true"><circle class="dial" cx="206" cy="190" r="10"/><path class="mark" d="M206 190l5-6"/></g></svg>`;
  return A(`${tag(x.t('vn.print.k'))}${say(esc(x.t('vn.print.say')), 0)}`)
    + V(table)
    + B(note(esc(x.t(bz ? 'vn.print.foot' : 'vn.print.footQuiet'))));
}

/** The poster of the concert: the archetype is the act that plays. */
function archetype(x: Ctx): string {
  const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
  const name = label(x, 'archetype.' + a.id, a.id); const mod = x.b.profile.modifier;
  const long = Math.max(...name.split(/\s+/).map((w) => [...w].length));
  return A(`${tag(x.t('vn.arch.k'))}<p class="vn-pre fi" style="--i:1">${esc(x.t('s.archetype.you'))}</p><h4 class="vn-arch fi" style="--len:${Math.max(7, long)};--i:2">${esc(name)}</h4>${mod ? `<p class="vn-mod fi" style="--i:3">${esc(label(x, 'modifier.' + mod, mod))}</p>` : ''}`)
    + V(`<div class="vn-poster"><button type="button" class="fig vn-arc" aria-label="${esc(name)}">${archetypeArt(x, name)}</button><div class="vn-tones" data-rove>${traits(x.s).map(([id, v]) => `<button type="button" class="vn-tone" style="--k:${(Math.max(0, Math.min(100, v)) / 100).toFixed(2)}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b><i aria-hidden="true"><i></i></i></button>`).join('')}</div></div>`);
}

/** The cassette to take away, with the year written on its label. */
function share(x: Ctx): string {
  const a = x.b.profile.archetype; const mod = x.b.profile.modifier;
  const name = a ? `${label(x, 'archetype.' + a.id, a.id)}${mod ? ` ${label(x, 'modifier.' + mod, mod)}` : ''}` : '';
  const row = (k: string, v: string, cls = '') => `<p class="vn-credit ${cls}"><span>${esc(k)}</span><b>${v}</b></p>`;
  return A(`${tag(x.t('vn.share.k'))}<h4 class="vn-title fi" style="--i:1"><span>${esc(x.t('vn.share.l1'))}</span> ${hi(esc(x.t('vn.share.l2')))}</h4>`)
    + V(`<div class="vn-mix"><div class="vn-mixlabel"><p class="vn-mixname" title="${esc(x.name)}">${esc(x.name)}</p><p class="vn-mixyear">Wrapped ${esc(x.b.period.label)}</p></div><div class="vn-mixwin" aria-hidden="true">${reel(0.9)}<i></i>${reel(0.2)}</div><div class="vn-mixfoot" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div><div class="vn-credits">${row(x.t('s.share.commits'), x.n(x.s['volume.commits']))}${row(x.t('s.share.days'), x.n(x.s['volume.activeDays']))}${name ? row(x.t('s.share.arch'), esc(name), 'long') : ''}</div>`);
}

const screens: DesignModule['screens'] = { open, commits, lines, calendar, streak, biggest, clock, chrono, words, languages, repos, pipes, net, reviews, growth, archetype, badges, print, share };
export default screens;
