/** Arcade: the year as a game of blocks. Every screen is a place of that world, drawn on one pixel grid. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import { figureName } from '../../figures';
import { imageOf } from '../../../features/badges/medal';
import { breakParts, esc, hashStr, icon } from '../../util';
import { A, V, B, dd, more, chronoKind, collaborators, traits, lockedBadges, badgeName, addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor, badgeArt } from '../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { tapVars } from '../../screens';
import type { Ctx } from '../../ctx';
import { px, sprite, cells } from './pixel';
import { at, ground, landscape, scene, seeded, BOMB, BUSH, CASTLE, COIN, CROWN, EMPTY, FIRE, FLAG, GOLEM, HALF, HEART, HERO, ITEMS, LARK, LOCK, MOON, MATE, OWL, PARCEL, PLACES, STAR, SUN, TREE, TROPHY } from './art';

/** The tag over a screen: where in the game it happens. */
const tag = (text: string, art: readonly string[]): string => `<p class="ar-tag fi">${sprite(art, 'ar-tagic')}<span>${esc(text)}</span></p>`;
const say = (text: string, i = 1): string => (text ? `<p class="ar-say fi" style="--i:${i}">${text}</p>` : '');
const big = (text: string | string[], cls = 'ar-big'): string => px(text, { cls: `${cls} ar-pop` });
const chip = (text: string): string => `<span class="ar-chip">${esc(text)}</span>`;
const note = (html: string, i = 7): string => `<p class="ar-note fi" style="--i:${i}">${html}</p>`;
/** A meter of `n` segments with `lit` of them on. */
const meter = (lit: number, cls = '', n = 10): string => `<span class="ar-meter ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < lit ? ' class="on"' : ''} style="--i:${i}"></i>`).join('')}</span>`;
const share1 = (v: number, max: number, n: number): number => (v > 0 ? Math.max(1, Math.round((v / max) * n)) : 0);
/** A sign for a day with commits or, without any, a plain block. */
const commitsOn = (x: Ctx, day: string): number => x.s['calendar.days'][day] ?? 0;
const dayName = (x: Ctx, day: string, v: number): string => esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: v })}`);
/** A long name that may break after a separator. */
const breakable = (name: string): string => breakParts(name).map(esc).join('<wbr>');

function open(x: Ctx): string {
  const l1 = x.t('s.open.l1'); const l2 = `${x.t('s.open.l2')} ${x.t('s.open.l3')}`;
  return A(`${tag(x.t('s.open.k', { name: x.name }), STAR)}<h4 class="ar-title">${big([l1, l2], 'ar-titlepx')}</h4><p class="ar-year">${big(x.b.period.label, 'ar-yearpx')}</p>`)
    + V(`<div class="ar-land">${landscape('ar-tall', 96, 112)}${landscape('ar-long', 208, 112)}</div>`)
    + B(`<p class="ar-start fi" data-more style="--i:5"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`);
}

/**
 * The combo: a climb with a step for each day and the hero at the top. On a phone it zigzags up in short flights; on a wide
 * stage it is one long staircase.
 */
function streak(x: Ctx): string {
  const n = x.s['streak.longest']; const { first, before } = streakDots(n); const start = x.s['streak.start'];
  const m = n - first + 1; const flight = Math.min(8, Math.max(4, m));
  let steps = '';
  for (let i = first; i <= n; i++) {
    const k = i - first; const day = start ? addDays(start, i - 1) : '';
    const v = day ? commitsOn(x, day) : 0;
    const p = k % flight; const col = Math.floor(k / flight) % 2 ? flight - 1 - p : p;
    const last = i === n; const mark = last || k === 0 || i % 10 === 0;
    const inner = `${last ? sprite(HERO, 'ar-runner') : ''}<span class="ar-num${mark ? ' mark' : ''}">${x.n(i)}</span>`;
    const cls = `ar-step${last ? ' hot' : ''}`; const place = `--k:${k};--c:${col};--i:${k}`;
    steps += v > 0 ? `<button type="button" class="${cls}" style="${place}" data-d="day:${day}" aria-label="${dayName(x, day, v)}">${inner}</button>` : `<i class="${cls}" style="${place}">${inner}</i>`;
  }
  const range = start && x.s['streak.end'] ? `${dayLabel(x.locale, start)} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
  return A(`${tag(x.t('s.streak.k'), FLAG)}<div class="ar-score"><div class="ar-huge">${big(x.n(n), 'ar-hugepx')}</div><p class="ar-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>`)
    + V(`<div class="ar-road" style="--m:${Math.max(4, m)};--flight:${flight}" data-rove>${steps}</div>`)
    + B(`${before ? note(esc(x.t('s.streak.before', { n: before })), 6) : ''}${range ? note(chip(range), 7) : ''}${more(x, 'streak', 8)}`);
}

/** The score: a prize block for each month, with more coins over it the more was done. */
function commits(x: Ctx): string {
  const total = x.s['volume.commits'];
  const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = months.map((m) => by.get(m) ?? 0); const max = Math.max(1, ...vals);
  const blocks = months.map((m, i) => {
    const v = vals[i]!; const best = v === max && v > 0;
    const coins = `<span class="ar-coins" aria-hidden="true">${sprite(COIN).repeat(share1(v, max, 5))}</span>`;
    const name = esc(monthName(x.locale, m));
    const box = `${coins}<span class="ar-q">${best ? sprite(STAR, 'ar-peak') : ''}<b>${x.n(v)}</b></span><small>${name}</small>`;
    return v > 0
      ? `<button type="button" class="ar-box${best ? ' pk' : ''}" style="--i:${i}" data-d="month:${m}" aria-label="${name} · ${esc(x.t('u.commits', { n: v }))}">${box}</button>`
      : `<i class="ar-box none" style="--i:${i}">${box}</i>`;
  }).join('');
  return A(`${tag(x.t('s.commits.k'), COIN)}<div class="ar-score">${say(esc(x.t('s.commits.say')), 0)}<div class="ar-huge" data-replay>${big(x.n(total), 'ar-hugepx')}</div><p class="ar-unit">${esc(total === 1 ? x.t('ar.commit') : x.t('u.commitsWord'))}</p></div>`)
    + V(`<div class="ar-boxes" data-rove>${blocks}</div>`)
    + B(`<p class="ar-chips fi" style="--i:7">${x.s['volume.perDay'] > 0 ? chip(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) })) : ''}${chip(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</p>${more(x, 'commits', 8)}`);
}

/** The places of a winding road of \`cols\` tiles for pieces of the given widths, never splitting one across a turn. */
function road(widths: number[], cols: number): { c: number; r: number; turn: boolean }[] {
  let at_ = 0;
  const places = widths.map((w) => {
    if ((at_ % cols) + w > cols) at_ += cols - (at_ % cols);
    const r = Math.floor(at_ / cols); const p = at_ % cols; at_ += w;
    return { c: (r % 2 ? cols - p - w : p) + 1, r: r + 1, turn: p + w === cols };
  });
  if (places.length) places[places.length - 1]!.turn = false;
  return places;
}

/** The level map: the whole period as one winding road, a sign where each month begins and a tile for each day. */
function calendar(x: Ctx): string {
  const days = x.s['calendar.days']; const max = Math.max(1, ...Object.values(days)); const bz = x.s['calendar.busiest'];
  const pieces: { w: number; cls: string; tag: 'button' | 'i'; attrs: string; inner: string }[] = [];
  for (const ym of periodMonths(x.b)) {
    const [y, m] = ym.split('-').map(Number) as [number, number];
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const total = Object.entries(days).filter(([k]) => k.startsWith(ym)).reduce((t, [, v]) => t + v, 0);
    const name = monthName(x.locale, ym);
    pieces.push({ w: 2, cls: 'mn', tag: total > 0 ? 'button' : 'i', attrs: total > 0 ? ` data-d="month:${ym}" aria-label="${esc(`${name} · ${x.t('u.commits', { n: total })}`)}"` : '', inner: esc(name) });
    for (let k = 1; k <= last; k++) {
      const key = `${ym}-${String(k).padStart(2, '0')}`; const c = days[key] ?? 0;
      const top = bz?.date === key;
      pieces.push({ w: 1, cls: `t l${c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4))}${top ? ' top' : ''}`, tag: c > 0 ? 'button' : 'i', attrs: c > 0 ? ` data-d="day:${key}" aria-label="${dayName(x, key, c)}"` : '', inner: top ? sprite(CROWN, 'ar-crown') : '' });
    }
  }
  const widths = pieces.map((p) => p.w);
  const narrow = road(widths, 19); const wide = road(widths, 34);
  const tiles = pieces.map((p, i) => {
    const a = narrow[i]!; const b = wide[i]!;
    const cls = `${p.cls}${a.turn ? ' turn' : ''}${b.turn ? ' wturn' : ''}`;
    return `<${p.tag}${p.tag === 'button' ? ' type="button"' : ''} class="${cls}" style="--c:${a.c};--r:${a.r};--wc:${b.c};--wr:${b.r};--s:${p.w};--d:${i}"${p.attrs}>${p.inner}</${p.tag}>`;
  }).join('');
  return A(`${tag(x.t('s.calendar.k'), CROWN)}${say(esc(x.t('s.calendar.say')), 0)}`)
    + V(`<div class="ar-path" data-rove>${tiles}</div>`)
    + B(`<p class="ar-note fi" style="--i:8">${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}${bz ? `<br>${esc(x.t('s.calendar.busiest'))} <b class="ar-hl">${esc(dayLabel(x.locale, bz.date))} · ${esc(x.t('u.commits', { n: bz.commits }))}</b>` : ''}</p>`);
}

/** The world map: each repository a place along the road, the more visited first; on a wide stage, each on ground as high as its commits. */
function repos(x: Ctx): string {
  const list = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...list.map((r) => r.commits));
  const places = list.map((r, i) => `<li style="--i:${i}"><button type="button" class="ar-place" data-d="repo:${esc(r.name)}" aria-label="${esc(`${r.name} · ${x.t('u.commits', { n: r.commits })}`)}"><span class="ar-house">${sprite(PLACES[i % PLACES.length]!)}</span><span class="ar-pillar" style="--k:${(r.commits / max).toFixed(2)}" aria-hidden="true"></span><span class="ar-sign"><b title="${esc(r.name)}">${esc(r.name)}</b><span class="ar-row"><em>${esc(x.t('u.commits', { n: r.commits }))}</em>${meter(share1(r.commits, max, 8), 'ar-thin', 8)}</span></span></button></li>`).join('');
  return A(`${tag(x.t('s.repos.k'), CASTLE)}${say(esc(list.length === 1 ? x.t('ar.repos.one') : `${x.t('s.repos.l1')} ${x.t('s.repos.l2')}`), 0)}`)
    + V(`<ol class="ar-world" data-rove>${places}</ol>`);
}

/** A potion bottle filled to its share. */
function bottle(pct: number, most: number, colour: string): string {
  const body = ['.....kkkkkk.....', '.....kddddk.....', '......k..k......', '......k..k......', '.....k....k.....', '...kk......kk...', '..k..........k..', '.k............k.', '.k............k.', '.k............k.', '.k............k.', '.k............k.', '.k............k.', '..k..........k..', '...kk......kk...', '.....kkkkkk.....'];
  // Filled against the fullest of the bag, so that small shares can still be told apart.
  const level = Math.max(1, Math.round((pct / most) * 9));
  const fill: string[] = body.map((row, y) => {
    if (y < 4 || y > 14 || y < 15 - level) return '.'.repeat(row.length);
    const a = row.indexOf('k'); const z = row.lastIndexOf('k');
    const inner = row.slice(a, z + 1).replace(/\./g, '#');
    return (row.slice(0, a) + inner).replace(/#/g, colour).padEnd(row.length, '.').replace(/k/g, '.');
  });
  return `<svg class="ar-sp ar-bottle" viewBox="0 0 16 16" shape-rendering="crispEdges" style="--w:16" aria-hidden="true"><g class="ar-liquid">${cells(fill)}<path class="c-w" d="M4 11h1v2h-1zM5 13h1v1h-1z"/></g>${cells(body)}</svg>`;
}

/** The inventory: a bottle for each language. */
function languages(x: Ctx): string {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
  const colours = ['m', 'p', 'o', 'u', 'y', 'e'];
  const slots = parts.map((p, i) => {
    const inner = `${bottle(p.pct, Math.max(...parts.map((o) => o.pct)), colours[i]!)}<b>${x.d(p.pct)}&#160;%</b><span title="${esc(p.name)}">${esc(p.name)}</span>`;
    return viewFor(x, p.key) ? `<button type="button" class="ar-slot${i ? '' : ' eq'}" style="--i:${i}" data-d="${esc(p.key)}">${inner}</button>` : `<div class="ar-slot${i ? '' : ' eq'}" style="--i:${i}">${inner}</div>`;
  }).join('');
  const top = langs[0]!.name;
  return A(`${tag(x.t('s.languages.k'), LOCK)}${say(esc(`${x.t('s.languages.l1')} ${x.t('s.languages.l2')}`), 0)}<p class="ar-name">${big(top, 'ar-namepx')}</p>`)
    + V(`<div class="ar-bag" data-n="${parts.length}" data-rove>${slots}</div>`)
    + B(x.s['code.languagesEstimated'] ? note(esc(x.t('s.languages.estimated'))) : '');
}

/** Building and demolishing: two walls of blocks against each other. */
function lines(x: Ctx): string {
  const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const max = Math.max(1, a, d); const net = x.s['volume.net'];
  const row = (cls: string, name: string, figure: string, v: number) => `<div class="ar-wall ${cls}"><p class="ar-walln">${esc(name)}</p><div class="ar-wallv">${big(figure, 'ar-midpx')}</div>${meter(share1(v, max, 16), 'ar-bricks', 16)}</div>`;
  const site = scene({ cls: 'ar-site', cols: 96, rows: 26, body: ground(96, 20, 6) + at(HERO, 8, 4, 'bob') + [0, 1, 2].map((r) => Array.from({ length: 4 - r }, (_, k) => `<path class="c-k" d="M${28 + k * 8 + r * 4} ${14 - r * 6}h7v6h-7z"/><path class="c-m" d="M${29 + k * 8 + r * 4} ${15 - r * 6}h5v4h-5z"/>`).join('')).join('') + at(BOMB, 70, 11, 'bob late') + `<g class="c-p"><path d="M82 17h3v3h-3zM87 14h2v2h-2zM85 9h2v2h-2zM91 18h3v2h-3z"/></g>` });
  return A(`${tag(x.t('s.lines.k'), BOMB)}${say(esc(x.t('s.lines.say')), 0)}`)
    + V(`<div class="ar-walls">${site}${row('up', x.t('s.lines.added'), `+${x.n(a)}`, a)}${row('down', x.t('s.lines.deleted'), `−${x.n(d)}`, d)}</div>`)
    + B(`${note(`${esc(x.t('s.lines.net'))} <b class="ar-hl">${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b>`)}${more(x, 'lines', 8)}`);
}

/** A conversation: the word said most, and the others as choices. */
function words(x: Ctx): string {
  const list = x.s['text.words']; const top = list[0]!; const max = Math.max(1, ...list.map((w) => w.count));
  const choices = list.map((w, i) => `<button type="button" class="ar-word" style="--i:${i};--k:${(w.count / max).toFixed(2)}" data-d="word:${esc(w.word)}" aria-label="${esc(`${w.word} · ${x.t('s.words.times', { n: w.count })}`)}"><span>${esc(w.word)}</span></button>`).join('');
  return A(`${tag(x.t('s.words.k'), STAR)}`)
    + V(`<div class="ar-talk"><div class="ar-bubble">${say(esc(`${x.t('s.words.l1')} ${x.t('s.words.l2')}`), 0)}<p class="ar-quote">${big(top.word, 'ar-wordpx')}</p><p class="ar-times">${esc(x.t('s.words.times', { n: top.count }))}</p></div><div class="ar-npc">${sprite(OWL, 'bob')}</div></div>`)
    + B(`<div class="ar-choices" data-rove>${choices}</div>`);
}

/** Day and night: a tower with a window for each hour, lit by what was done in it. */
function clock(x: Ctx): string {
  const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
  const windows = h.map((v, i) => {
    const l = v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4));
    const cls = `ar-win l${l}${i === peak ? ' pk' : ''}`; const inner = `<span>${String(i).padStart(2, '0')}</span>`;
    return v > 0 ? `<button type="button" class="${cls}" style="--i:${i}" data-d="hour:${i}" aria-label="${String(i).padStart(2, '0')}:00 · ${esc(x.t('u.commits', { n: v }))}">${inner}</button>` : `<i class="${cls}" style="--i:${i}">${inner}</i>`;
  }).join('');
  const night = peak >= 21 || peak < 7;
  return A(`${tag(x.t('s.clock.k'), night ? MOON : SUN)}${say(esc(x.t('s.clock.l1')), 0)}<div class="ar-huge">${big(`${peak}:00`, 'ar-hugepx')}</div>`)
    + V(`<div class="ar-block"><div class="ar-roof">${sprite(MOON)}<span></span>${sprite(SUN)}</div><div class="ar-windows" data-rove>${windows}</div><div class="ar-door"></div></div>`)
    + B(note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))));
}

/** Character select: the lark or the owl. */
function chrono(x: Ctx): string {
  const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
  const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
  const card = (who: 'lark' | 'owl', art: readonly string[], name: string, v: number) => `<div class="ar-pick ${who}${kind === who ? ' on' : kind === 'day' ? ' half' : ''}">${kind === who ? '<span class="ar-p1" aria-hidden="true"></span>' : ''}${sprite(art, 'bob')}<b>${esc(name)}</b>${meter(Math.round(v / 10), 'ar-power')}</div>`;
  return A(`${tag(x.t('s.chrono.k'), OWL.slice(0, 8))}${say(esc(x.t('s.chrono.l1')), 0)}<p class="ar-name">${big(x.t(`ar.chrono.${kind}`), 'ar-namepx')}</p>`)
    + V(`<div class="ar-select" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">${card('lark', LARK, x.t('s.chrono.endLark'), 100 - pct)}${card('owl', OWL, x.t('s.chrono.endOwl'), pct)}</div><p class="ar-read">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`)
    + B(`<div class="ar-plates fi" style="--i:7"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`);
}

/** The boss of the level: the biggest commit. */
function biggest(x: Ctx): string {
  const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
  const arena = scene({ cls: 'ar-arena', cols: 60, rows: 36, body: ground(60, 30, 6) + at(TREE, -5, 19) + at(HERO, 6, 14, 'bob') + at(GOLEM, 32, 11, 'loom') + `<path class="c-y" d="M23 17h4v4h-4zM24 13h2v3h-2zM24 22h2v3h-2zM19 18h3v2h-3zM28 18h3v2h-3zM20 14h2v2h-2zM28 14h2v2h-2zM20 22h2v2h-2zM28 22h2v2h-2z"/><path class="c-w" d="M24 18h2v2h-2z"/>` });
  const talk = `<span class="ar-hp"><span>${x.n(g.files)} ${esc(x.t(g.files === 1 ? 'ar.file' : 'u.files'))}</span>${meter(16, 'ar-life', 16)}</span><span class="ar-msg" title="${esc(g.message)}">${esc(g.message)}</span><span class="ar-meta">${breakable(g.repo)} · ${esc(g.sha)}</span>`;
  return A(`${tag(x.t('s.biggest.k'), CROWN)}${say(esc(`${x.t('s.biggest.l1')} ${x.t('s.biggest.l2')}`), 0)}`)
    + V(`<div class="ar-fight">${arena}<div class="ar-hits"><p class="add">${big(`+${x.n(g.additions)}`, 'ar-midpx')}<span>${esc(x.t('s.lines.added'))}</span></p><p class="del">${big(`−${x.n(g.deletions)}`, 'ar-midpx')}<span>${esc(x.t('s.lines.deleted'))}</span></p></div>${viewFor(x, 'commit:biggest') ? `<button type="button" class="ar-dialog" data-d="commit:biggest">${talk}</button>` : `<div class="ar-dialog">${talk}</div>`}</div>`)
    + B(note(chip(dayLabel(x.locale, g.date))));
}

/** Lives: ten hearts, one for each tenth of the pipelines that came out green. */
function pipes(x: Ctx): string {
  const pct = x.s['delivery.successPct'] as number; const halves = Math.round(pct / 5);
  const hearts = Array.from({ length: 10 }, (_, i) => `<span style="--i:${i}">${sprite(halves >= (i + 1) * 2 ? HEART : halves === i * 2 + 1 ? HALF : EMPTY, 'ar-heart')}</span>`).join('');
  const total = x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number });
  return A(`${tag(x.t('s.pipes.k'), HEART)}<div class="ar-huge">${big(`${Math.round(pct)} %`, 'ar-hugepx')}</div>${say(esc(x.t('s.pipes.say')), 1)}`)
    + V(`<div class="ar-lives" aria-hidden="true">${hearts}</div>`)
    + B(`<p class="ar-chips fi" style="--i:8">${viewFor(x, 'pipes') ? '' : chip(total)}${x.s['delivery.fixed'] ? chip(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] })) : ''}</p>${viewFor(x, 'pipes') ? `<button type="button" class="dtl fi" data-more style="--i:9" data-d="pipes"><span>${esc(total)}</span></button>` : ''}`);
}

/**
 * The party around the player on rings of friendship: the closer somebody is, the nearer they stand and the more hearts they
 * have. Everybody is the same figure with their initials on it.
 */
function net(x: Ctx): string {
  const people = collaborators(x);
  // Directions from the player, in an order that keeps the closest apart: upright on a phone, sideways on a wide stage.
  const upright = [-90, 90, -30, 150, 30, 210]; const sideways = [180, 0, -120, 60, -60, 120];
  const unit = (deg: number) => [Math.cos((deg * Math.PI) / 180).toFixed(3), Math.sin((deg * Math.PI) / 180).toFixed(3)] as const;
  const members = people.map((p, i) => {
    const [ux, uy] = unit(upright[i]!); const [wx, wy] = unit(sideways[i]!);
    const hearts = Math.max(1, Math.ceil(p.closeness * 3));
    const initials = p.login.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase() || '?';
    const inner = `<span class="ar-body">${sprite(MATE, `ar-mate suit${i + 1}`)}<span class="ar-ini" aria-hidden="true">${esc(initials)}</span></span><span class="ar-who" title="${esc(p.login)}">${esc(p.login)}</span><span class="ar-bond" aria-hidden="true">${sprite(HEART).repeat(hearts)}</span>`;
    const name = esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`);
    const place = `--f:${((1 - p.closeness) / 0.88).toFixed(3)};--ux:${ux};--uy:${uy};--wx:${wx};--wy:${wy};--i:${i}`;
    return viewFor(x, `person:${p.login}`) ? `<button type="button" class="ar-member" style="${place}" data-d="person:${esc(p.login)}" aria-label="${name}">${inner}</button>` : `<div class="ar-member" style="${place}">${inner}</div>`;
  }).join('');
  const closest = people.slice(0, 2).map((p) => `<b class="ar-hl">${breakable(p.login)}</b>`).join(` ${esc(x.t('u.and'))} `);
  return A(`${tag(x.t('s.net.k'), FIRE.slice(0, 9))}${say(esc(x.t('s.net.say')), 0)}`)
    + V(`<div class="ar-camp" role="group" aria-label="${esc(x.t('s.net.alt'))}"><i class="ar-ring r0" aria-hidden="true"></i><i class="ar-ring r1" aria-hidden="true"></i><i class="ar-ring r2" aria-hidden="true"></i><div class="ar-me">${sprite(HERO, 'bob')}<span class="ar-who">${esc(x.t('s.net.me'))}</span></div><div data-rove>${members}</div></div>`)
    + B(closest ? note(`${esc(x.t('s.net.closest'))} ${closest}`, 8) : '');
}

/** The delivery round: the player carries parcels one way and a mate brings others back, as many as the reviews of each. */
function reviews(x: Ctx): string {
  const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0; const gave = g >= r;
  const max = Math.max(1, g, r); const first = x.s['collab.avgFirstReviewHours'];
  const lane = (cls: string, v: number, name: string, who: readonly string[]) => {
    const parcels = Array.from({ length: share1(v, max, 8) }, (_, i) => `<i style="--i:${i}">${sprite(PARCEL)}</i>`).join('');
    const inner = `<span class="ar-tally">${big(x.n(v), 'ar-midpx')}<span class="ar-lbl">${esc(name)}</span></span><span class="ar-belt" aria-hidden="true">${sprite(who, 'ar-porter')}<span class="ar-parcels">${parcels}</span><span class="ar-arrow"></span></span>`;
    return viewFor(x, 'reviews') ? `<button type="button" class="ar-lane ${cls}" data-d="reviews">${inner}</button>` : `<div class="ar-lane ${cls}">${inner}</div>`;
  };
  return A(`${tag(x.t('s.reviews.k'), COIN)}${say(esc(g === r ? x.t('ar.reviews.even') : `${x.t(gave ? 's.reviews.more1' : 's.reviews.less1')} ${x.t(gave ? 's.reviews.more2' : 's.reviews.less2')}`), 0)}`)
    + V(`<div class="ar-round" data-rove>${lane('give', g, x.t('s.reviews.given'), HERO)}${lane('get', r, x.t('s.reviews.received'), MATE)}</div>`)
    + B(first !== null ? note(`${esc(x.t('s.reviews.first'))} <b class="ar-hl">${esc(x.t('u.hours', { v: x.d(first as number) }))}</b>`, 8) : '');
}

/** Level up: the two halves of the year, stat by stat. */
function growth(x: Ctx): string {
  const g = x.s.growth as NonNullable<Stats['growth']>;
  const row = (id: string, name: string, a: number | null, b: number | null, unit: string, lower = false) => {
    if (a === null || b === null) return '';
    const delta = a ? Math.round(((b - a) / a) * 100) : 0; const good = lower ? b <= a : b >= a; const same = a === b || (!!a && !delta);
    // From nothing there is no percentage: the difference itself is shown.
    const change = same ? x.t('jx.same') : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
    const half = (key: string, v: number, cls: string) => `<span class="ar-half ${cls}"><span class="ar-stv">${px(x.d(v), { cls: 'ar-statpx' })}${unit ? `<em>${esc(unit.trim())}</em>` : ''}</span><span>${esc(x.t(key))}</span></span>`;
    return `<li><button type="button" class="ar-stat" data-d="growth:${id}"><span class="ar-stath"><span>${esc(name)}</span><b class="${same ? 'same' : `${b > a ? 'rise' : 'fall'}${good ? '' : ' worse'}`}">${esc(change)}</b></span><span class="ar-evo">${half(g.until ? 's.growth.p1' : 's.growth.h1', a, 'was')}<span class="ar-arrow" aria-hidden="true"></span>${half(g.until ? 's.growth.p2' : 's.growth.h2', b, 'is')}</span></button></li>`;
  };
  return A(`${tag(x.t('s.growth.k'), STAR)}${say(esc(`${x.t('s.growth.l1')} ${x.t('s.growth.l2')}`), 0)}`)
    + V(`<ul class="ar-stats" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '')}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</ul>`)
    + B(g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 8) : '');
}

/** The trophy shelf: every badge in its slot, the ones still to win in grey. */
function badges(x: Ctx): string {
  const earned = x.b.profile.badges; const locked = lockedBadges(x); const all = earned.length + locked.length;
  const size = all <= 8 ? 's' : all <= 15 ? 'm' : all <= 24 ? 'l' : 'xl';
  const cell = (e: EarnedBadge | LockedBadge, name: string, lock: boolean, i: number) => {
    const m = badgeArt(x, e, name, lock);
    return `<button type="button" class="ar-bd${lock ? ' lock' : ''} k${i % 4}" style="--i:${i}" data-d="badge:${esc(e.id)}" title="${esc(name)}"><span class="ar-medal${m.cls}"${m.attr}>${m.inner}${lock ? sprite(LOCK, 'ar-lock') : ''}</span><span class="ar-bdn">${esc(name)}</span></button>`;
  };
  const slots = [
    ...earned.map((e, i) => cell(e, label(x, 'badge.' + e.id, e.id), false, i)),
    ...locked.map((e, i) => cell(e, badgeName(x, e), true, earned.length + i)),
  ].join('');
  return A(`${tag(x.t('s.badges.k'), TROPHY.slice(0, 9))}${say(esc(earned.length ? `${x.t('s.badges.l1')} ${x.t('s.badges.l2', { n: earned.length })}` : x.t('ar.badges.none')), 0)}`)
    + V(`<div class="ar-shelf" data-size="${size}" data-rove>${slots}</div>`)
    + B(note(esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all')), 9));
}

/** The island of the year: the days laid in a spiral from the middle, each one raised by what was done in it. */
function print(x: Ctx): string {
  const days: string[] = [];
  for (let d = x.b.period.start.slice(0, 10); d <= x.b.period.end.slice(0, 10) && days.length < 366; d = addDays(d, 1)) days.push(d);
  const map = x.s['calendar.days']; const max = Math.max(1, ...Object.values(map)); const bz = x.s['calendar.busiest']?.date;
  // The places nearest the middle, one for each day, with a ragged coast that is always the same for the same person.
  const r = seeded(hashStr(x.b.person.id));
  const reach = Math.ceil(Math.sqrt(days.length / Math.PI)) + 3;
  const places: { x: number; y: number; far: number }[] = [];
  for (let py = -reach; py <= reach; py++) for (let qx = -reach; qx <= reach; qx++) places.push({ x: qx, y: py, far: Math.hypot(qx, py) + r() * 1.7 });
  places.sort((p, q) => p.far - q.far);
  const isle = places.slice(0, days.length);
  const edge = Math.max(...isle.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)))) + 2;
  const taken = new Set(isle.map((p) => `${p.x},${p.y}`));
  const cell = (v: number) => (v + edge) * 4;
  let shore = ''; let flat = ''; let land = ''; let flag = ''; let sea = '';
  for (let py = -edge; py <= edge; py++) for (let qx = -edge; qx <= edge; qx++) {
    if (taken.has(`${qx},${py}`)) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => taken.has(`${qx + i!},${py + j!}`));
    if (near) shore += `M${cell(qx)} ${cell(py)}h4v4h-4z`;
    else if (r() < 0.09 && Math.hypot(qx, py) < edge) sea += `M${cell(qx) + 1} ${cell(py) + 2}h2v1h-2z`;
  }
  isle.forEach((p, i) => {
    const day = days[i]!; const v = map[day] ?? 0; const ox = cell(p.x); const oy = cell(p.y);
    if (v === 0) { flat += `M${ox} ${oy}h4v4h-4z`; return; }
    const k = v / max;
    const tile = k > 0.55 ? ['mkkm', 'kyyk', 'kwwk', 'gddg'] : k > 0.3 ? ['mggm', 'gggg', 'mggm', 'mdmm'] : k > 0.14 ? ['mmmm', 'mmgm', 'mgmm', 'mmmm'] : ['mmmm', 'mmmm', 'mmmm', 'mmmm'];
    // The place is set outside what is pressed, so a press effect acts on the tile where it is.
    land += `<g transform="translate(${ox} ${oy})"><g data-d="day:${day}" aria-label="${dayName(x, day, v)}">${cells(tile)}</g></g>`;
    if (day === bz) flag = at(FLAG, ox + 1, oy - 8, 'bob');
  });
  const w = edge * 8 + 4;
  const island = `<svg class="ar-island" viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges" role="group" aria-label="${esc(x.t('s.print.alt'))}" data-rove><path class="c-u faint" d="${sea}"/><path class="c-y" d="${shore}"/><path class="ar-flat" d="${flat}"/>${land}<g class="ar-flag">${flag}</g></svg>`;
  return A(`${tag(x.t('s.print.k'), FLAG)}${say(esc(x.t('s.print.l1')), 0)}`)
    + V(island)
    + B(note(esc(x.t('s.print.foot'))));
}

/** The character: the hero with what the archetype carries. */
function archetype(x: Ctx): string {
  const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
  const name = label(x, 'archetype.' + a.id, a.id); const mod = x.b.profile.modifier;
  const picture = imageOf(x.b.profile.images, a.image);
  // The hero carries the image of the rule, if it has one, or the item of its figure.
  const carried = picture ? `<img class="ar-item ar-picture" src="${esc(picture)}" alt="${esc(name)}">` : sprite(ITEMS[figureName(a.id, a.emblem)]!, 'ar-item');
  return A(`${tag(x.t('s.archetype.k'), CROWN)}${say(esc(x.t('s.archetype.you')), 0)}<p class="ar-name">${big(name, 'ar-archpx')}</p>${mod ? `<p class="ar-mod fi" style="--i:3">${esc(label(x, 'modifier.' + mod, mod))}</p>` : ''}`)
    + V(`<button type="button" class="fig ar-card" aria-label="${esc(name)}">${sprite(HERO, 'ar-char bob')}${carried}<span class="ar-pedestal" aria-hidden="true"></span></button><div class="ar-traits" data-rove>${traits(x.s).map(([id, v]) => `<button type="button" class="ar-trait" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b>${meter(Math.round(v / 10), 'is')}</button>`).join('')}</div>`);
}

/** The end of the game: the trophy and the table of the best. */
function share(x: Ctx): string {
  const a = x.b.profile.archetype; const mod = x.b.profile.modifier;
  const name = a ? `${label(x, 'archetype.' + a.id, a.id)}${mod ? ` ${label(x, 'modifier.' + mod, mod)}` : ''}` : '';
  const party = scene({ cls: 'ar-party', cols: 72, rows: 36, body: ground(72, 30, 6) + at(BUSH, 3, 25) + at(TREE, 60, 19) + at(HERO, 23, 14, 'bob') + at(TROPHY, 37, 18) + at(STAR, 16, 8, 'bob late') + at(STAR, 52, 6, 'bob') + at(COIN, 30, 3, 'bob late') + at(COIN, 45, 12, 'bob') });
  let conf = ''; const r = seeded(91);
  for (let i = 0; i < 28; i++) conf += `<i class="c${i % 4}" style="left:${Math.round(r() * 96 + 2)}%;--d:${(r() * 2.4).toFixed(2)}s;--h:${Math.round(r() * 70 + 10)}%"></i>`;
  const rowOf = (k: string, v: string, cls = '') => `<div class="ar-line ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`;
  return `<div class="ar-confetti" aria-hidden="true">${conf}</div>` + A(`${tag(x.t('s.share.k'), TROPHY.slice(0, 9))}<h4 class="ar-title">${big([x.t('s.share.l1'), x.t('s.share.l2')], 'ar-endpx')}</h4>`)
    + V(`${party}<div class="ar-board">${rowOf(x.t('s.share.commits'), x.n(x.s['volume.commits']))}${rowOf(x.t('s.share.days'), x.n(x.s['volume.activeDays']))}${name ? rowOf(x.t('s.share.arch'), esc(name), 'long') : ''}</div>`);
}

const screens: DesignModule['screens'] = { open, commits, lines, calendar, streak, biggest, clock, chrono, words, languages, repos, pipes, net, reviews, growth, archetype, badges, print, share };
export default screens;
