/** A year told by a phosphor console: a boot, a log, panes, a tree, a printout and the end of the session. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import { breakParts, esc, icon } from '../../util';
import { addDays, badgeName, chronoKind, collaborators, dayLabel, dd, label, lockedBadges, monthName, periodMonths, streakDots, traits, viewFor, archetypeArt, badgeArt } from '../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { tapVars, type Ctx } from '../../screens';
import { blocks, mountain, sprite } from './glyphs';

const screen = (name: string, body: string): string => `<div class="tm tm-${name}">${body}</div>`;
/** A command being typed at the prompt: it names the screen for whoever reads consoles; the headline says it for everybody. */
const cmd = (x: Ctx, text: string): string => `<p class="tm-cmd" aria-hidden="true"><b>~/${esc(x.b.period.label)} $</b> <span class="tm-type" style="--n:${text.length}"><span>${esc(text)}</span></span><i class="tm-cur"></i></p>`;
const head = (x: Ctx, command: string, title: string): string => `<header class="tm-head">${cmd(x, command)}<h4 class="tm-h tm-in" style="--i:1">${title}</h4></header>`;
const mark = (s: string): string => `<em>${s}</em>`;
const more = (x: Ctx, key: string, i: number): string => (viewFor(x, key) ? `<button type="button" class="tm-more tm-in" style="--i:${i}" data-more data-d="${esc(key)}">[ ${esc(x.t('d.more'))} ]</button>` : '');
/** A name that may break only where its own separators are. */
const soft = (s: string): string => breakParts(s).map(esc).join('<wbr>');
const signed = (x: Ctx, v: number): string => `${v >= 0 ? '+' : '−'}${x.n(Math.abs(v))}`;
/** Font size, in hundredths of the box, that lets a text of this length take one line of a monospaced face. */
const fitted = (s: string, max: number): string => `--fit:${Math.min(max, 162 / Math.max(1, [...s].length)).toFixed(2)}`;

const screens: DesignModule['screens'] = {
  open: (x) => {
    const year = x.b.period.label;
    const parts = /^\d{4}$/.test(year) ? [year.slice(0, 2), year.slice(2)] : [year];
    const log: string[] = [x.t('tm.boot.git')];
    if (x.s['volume.repos'] > 0) log.push(x.t('tm.boot.repos', { n: x.n(x.s['volume.repos']) }));
    if (x.s['code.languages'].length) log.push(x.t('tm.boot.langs', { n: x.s['code.languages'].length }));
    if (x.s['volume.activeDays'] > 0) log.push(x.t('tm.boot.days', { n: x.n(x.s['volume.activeDays']) }));
    log.push(x.t('tm.boot.ready'));
    return screen('open',
      `<div class="tm-boot">${cmd(x, `git wrapped --year ${year}`)}<ol>${log.map((l, i) => `<li class="tm-in" style="--i:${i * 2 + 2}"><span>${esc(l)}</span><b>[ ok ]</b></li>`).join('')}</ol></div>`
      + `<div class="tm-year">${parts.map((p) => blocks(p, year)).join('')}${parts.length > 1 ? `<span class="tm-year1">${blocks(year, year)}</span>` : ''}</div>`
      + `<div class="tm-hello"><p class="tm-hi tm-in" style="--i:12">${esc(x.t('tm.open.hello', { name: x.name }))}</p><h4 class="tm-h tm-in" style="--i:13">${esc(x.t('tm.open.title'))}</h4><p class="tm-go tm-in" style="--i:15" data-more><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span><i class="tm-cur"></i></p></div>`);
  },

  clock: (x) => {
    const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
    const time = `${String(peak).padStart(2, '0')}:00`;
    const side = (i: number, cls: string) => {
      const v = h[i] ?? 0; const inner = `<span class="tm-pv">${v ? x.n(v) : ''}</span><span class="tm-pt"><i style="--w:${v ? Math.max(3, Math.round((v / max) * 100)) : 0};--i:${i % 12}"></i></span>`;
      return v > 0
        ? `<button type="button" class="tm-hh ${cls}${i === peak ? ' pk' : ''}" data-d="hour:${i}" aria-label="${esc(`${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
        : `<span class="tm-hh ${cls}">${inner}</span>`;
    };
    // The morning grows to the left of the middle and the afternoon to the right, hour against hour.
    const rows = Array.from({ length: 12 }, (_, i) => `<div class="tm-prow">${side(i, 'am')}<span class="tm-ph" aria-hidden="true"><b${i === peak ? ' class="pk"' : ''}>${String(i).padStart(2, '0')}</b><b${i + 12 === peak ? ' class="pk"' : ''}>${i + 12}</b></span>${side(i + 12, 'pm')}</div>`).join('');
    return screen('clock', head(x, 'diff am.log pm.log', esc(x.t('tm.clock.h')))
      + `<div class="tm-time">${blocks(time)}</div>`
      + `<div class="tm-pyr"><p class="tm-pkey" aria-hidden="true"><span>--- a.m.</span><span>+++ p.m.</span></p><div class="tm-prows" data-rove>${rows}</div></div>`
      + `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</p>`);
  },

  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const pct = Math.round(((Math.max(-80, Math.min(80, Math.round(score * 2.4))) + 90) / 180) * 100);
    const read = pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct });
    const stamp = (when: string, time: string | null, i: number) => (time ? `<div class="tm-box tm-in" style="--i:${i}"><span>${esc(when)}</span><b>${esc(time)}</b></div>` : '');
    return screen('chrono', head(x, 'who -b', `${esc(x.t('s.chrono.l1'))} ${mark(esc(x.t('s.chrono.' + kind)))}`)
      + `<div class="tm-art">${sprite(kind, x.t('s.chrono.' + kind))}</div>`
      + `<div class="tm-scale tm-in" style="--i:4"><div class="tm-ends"><span>${esc(x.t('s.chrono.endLark'))}</span><span>${esc(x.t('s.chrono.endOwl'))}</span></div><div class="tm-rail" aria-hidden="true"><span style="--p:${pct}"><i></i></span></div><p>${esc(read)}</p></div>`
      + `<div class="tm-stamps">${stamp(x.t('s.chrono.earliest'), x.s['rhythm.earliest'], 5)}${stamp(x.t('s.chrono.latest'), x.s['rhythm.latest'], 6)}</div>`);
  },

  calendar: (x) => {
    const days = x.s['calendar.days']; const max = Math.max(1, ...Object.values(days)); const bz = x.s['calendar.busiest'];
    const level = (c: number) => (c <= 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4)));
    const map = periodMonths(x.b).map((ym, row) => {
      const [y, m] = ym.split('-').map(Number) as [number, number];
      const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
      let cells = ''; let sum = 0;
      for (let k = 1; k <= 31; k++) {
        const key = `${ym}-${String(k).padStart(2, '0')}`; const c = k <= n ? days[key] ?? 0 : 0; sum += c;
        cells += k > n ? '<i class="q"></i>' : c > 0
          ? `<button type="button" class="d l${level(c)}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`
          : '<i class="d l0"></i>';
      }
      const name = esc(monthName(x.locale, ym).replace('.', ''));
      const tag = sum > 0 ? `<button type="button" class="tm-mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${x.t('u.commits', { n: sum })}`)}">${name}</button>` : `<span class="tm-mn">${name}</span>`;
      return `<div class="tm-mrow" style="--i:${row}">${tag}<span class="tm-days">${cells}</span><span class="tm-sum">${x.n(sum)}</span></div>`;
    }).join('');
    return screen('cal', head(x, 'git log --calendar', esc(x.t('s.calendar.say')))
      + `<div class="tm-panel tm-map"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.cal.tab'))}</p><div class="tm-ruler" aria-hidden="true"><span></span><span class="tm-days">${Array.from({ length: 31 }, (_, i) => `<i>${i === 0 || (i + 1) % 5 === 0 ? i + 1 : ''}</i>`).join('')}</span><span></span></div><div class="tm-months" data-rove>${map}</div><p class="tm-key" aria-hidden="true">${esc(x.t('tm.less'))}<i class="d l0"></i><i class="d l1"></i><i class="d l2"></i><i class="d l3"></i><i class="d l4"></i>${esc(x.t('tm.more'))}</p></div>`
      + `<div class="tm-facts tm-in" style="--i:9"><p>${esc(x.t('s.calendar.days', { n: x.n(x.s['volume.activeDays']) }))}</p>${bz ? `<p>${esc(x.t('s.calendar.busiest'))} ${mark(esc(`${dayLabel(x.locale, bz.date)} · ${x.t('u.commits', { n: bz.commits })}`))}</p>` : ''}</div>`);
  },

  streak: (x) => {
    const n = x.s['streak.longest']; const { first, before } = streakDots(n); const start = x.s['streak.start'];
    const run = Array.from({ length: Math.max(0, n - first + 1) }, (_, k) => {
      const day = start ? addDays(start, first + k - 1) : '';
      return { no: first + k, day, c: day ? x.s['calendar.days'][day] ?? 0 : 0 };
    });
    const max = Math.max(1, ...run.map((r) => r.c));
    // Newest at the foot, as a log is written; the columns are read one after the other.
    const lines = run.map((r, k) => {
      const at = `style="--i:${k}" class="tm-line${r.no === n ? ' end' : ''}"`;
      const inner = `<span class="tm-no">${String(r.no).padStart(2, '0')}</span><span class="tm-load"><i style="--w:${r.c ? Math.max(8, Math.round((r.c / max) * 100)) : 0}%"></i></span><span class="tm-val">${x.n(r.c)}</span>`;
      return r.c > 0 ? `<button type="button" ${at} data-d="day:${r.day}" aria-label="${esc(`${dayLabel(x.locale, r.day)} · ${x.t('u.commits', { n: r.c })}`)}">${inner}</button>` : `<span ${at}>${inner}</span>`;
    }).join('');
    const range = x.s['streak.start'] && x.s['streak.end'] ? `${dayLabel(x.locale, x.s['streak.start'])} → ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return screen('streak', head(x, 'uptime --longest', esc(x.t('tm.streak.h')))
      + `<div class="tm-count">${blocks(x.n(n))}<p class="tm-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p></div>`
      + (lines ? `<div class="tm-panel tm-tail"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.streak.tab'))}</p>${before ? `<p class="tm-before">… ${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}<div class="tm-entries" style="--rows:${Math.ceil(run.length / 2)};--wide:${Math.ceil(run.length / 3)}" data-rove>${lines}</div></div>` : '')
      + `<div class="tm-facts tm-in" style="--i:8">${range ? `<p>${esc(range)}</p>` : ''}${more(x, 'streak', 9)}</div>`);
  },

  commits: (x) => {
    const total = x.s['volume.commits'];
    const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits])); const max = Math.max(1, ...months.map((m) => by.get(m) ?? 0));
    const table = months.map((m, i) => {
      const v = by.get(m) ?? 0; const name = esc(monthName(x.locale, m).replace('.', ''));
      const inner = `<span class="tm-lab">${name}</span><span class="tm-track"><i style="--w:${v ? Math.max(3, Math.round((v / max) * 100)) : 0};--i:${i}"></i></span><span class="tm-val">${x.n(v)}</span>`;
      return v > 0
        ? `<button type="button" class="tm-bar${v === max ? ' pk' : ''}" data-d="month:${m}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}">${inner}</button>`
        : `<div class="tm-bar">${inner}</div>`;
    }).join('');
    const notes = [x.s['volume.perDay'] > 0 ? x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }) : '', x.t('s.commits.repos', { n: x.s['volume.repos'] })].filter(Boolean);
    return screen('commits', head(x, 'git rev-list --count HEAD', esc(x.t('s.commits.say')))
      + `<div class="tm-count" data-replay aria-label="${esc(x.t('u.commits', { n: total }))}">${blocks(x.n(total))}<p class="tm-unit">${esc(x.t(total === 1 ? 'tm.commit1' : 'tm.commitN'))}</p></div>`
      + `<div class="tm-panel tm-log"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.commits.tab'))}</p><div class="tm-rows" data-rove>${table}</div></div>`
      + `<div class="tm-facts tm-in" style="--i:8">${notes.map((t) => `<p>${esc(t)}</p>`).join('')}${more(x, 'commits', 9)}</div>`);
  },

  languages: (x) => {
    const all = x.s['code.languages'].slice(0, 5);
    const rest = Math.max(0, 100 - all.reduce((t, l) => t + l.pct, 0));
    const parts = [...all.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
    const pane = (i: number): string => {
      const p = parts[i] as { name: string; pct: number; key: string };
      return `<button type="button" class="tm-split t${i}" style="--g:${Math.max(9, p.pct)};--i:${i}" data-d="${esc(p.key)}" aria-label="${esc(`${p.name} · ${x.d(p.pct)} %`)}"><span class="tm-nm" title="${esc(p.name)}">${esc(p.name)}</span><b>${x.d(p.pct)}<small>%</small></b></button>`;
    };
    // Panes of a split console: each one halves what is left, turn about, with an area that follows its share.
    const split = (i: number): string => {
      if (i === parts.length - 1) return pane(i);
      const left = parts.slice(i + 1).reduce((t, p) => t + Math.max(9, p.pct), 0);
      return `${pane(i)}<div class="tm-rest ${i % 2 ? 'a' : 'b'}" style="--g:${left}">${split(i + 1)}</div>`;
    };
    const top = x.s['code.languages'][0] as { name: string };
    return screen('langs', head(x, 'du -sh ./*', `${esc(x.t('tm.langs.h'))} ${mark(esc(top.name))}`)
      + `<div class="tm-tmux" data-rove>${split(0)}</div>`
      + (x.s['code.languagesEstimated'] ? `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.languages.estimated'))}</p>` : ''));
  },

  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...r.map((v) => v.commits));
    const nodes = r.map((v, i) => `<li style="--i:${i}"><button type="button" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}"><span class="tm-dir">${soft(v.name)}/</span><span class="tm-val">${esc(x.t('u.commits', { n: v.commits }))}</span><span class="tm-track"><i style="--w:${Math.max(3, Math.round((v.commits / max) * 100))};--i:${i}"></i></span></button></li>`).join('');
    return screen('repos', head(x, 'tree -L 1 ~/repos', `${esc(x.t('s.repos.l1'))} ${esc(x.t('s.repos.l2'))}`)
      + `<div class="tm-tree"><p class="tm-root" aria-hidden="true">~/repos</p><ul data-rove>${nodes}</ul></div>`);
  },

  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const changed = g.additions + g.deletions;
    const added = changed ? Math.round((g.additions / changed) * 100) : 100;
    return screen('biggest', head(x, `git show --stat ${g.sha}`, `${esc(x.t('s.biggest.l1'))} ${mark(esc(x.t('s.biggest.l2')))}`)
      + `<div class="tm-commit tm-in" style="--i:3"${dd(x, 'commit:biggest')}><p class="tm-sha">commit ${esc(g.sha)}</p><p>${esc(dayLabel(x.locale, g.date))} · ${soft(g.repo)}</p><p class="tm-msg" title="${esc(g.message)}">${esc(g.message)}</p></div>`
      + `<div class="tm-mount">${mountain(changed ? g.deletions / changed : 0)}</div>`
      + `<div class="tm-stat tm-in" style="--i:6"><p><b class="a">+${x.n(g.additions)}</b><b class="d">−${x.n(g.deletions)}</b><span>${x.n(g.files)} ${esc(x.t('u.files'))}</span></p><div class="tm-ratio" aria-hidden="true"><i style="--w:${Math.max(2, Math.min(98, added))}"></i></div></div>`);
  },

  lines: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions'];
    // A diff stat as large as the screen: of its signs, as many are a plus as the share of what was added.
    const CELLS = 320; const plus = a + d > 0 ? Math.max(a > 0 ? 1 : 0, Math.min(d > 0 ? CELLS - 1 : CELLS, Math.round((a / (a + d)) * CELLS))) : 0;
    const wall = Array.from({ length: CELLS }, (_, i) => (a + d === 0 ? '<i>·</i>' : i < plus ? '<i class="a">+</i>' : '<i class="d">−</i>')).join('');
    const sum = (cls: string, sign: string, name: string, v: number) => {
      const figure = `${sign}${x.n(v)}`;
      return `<p class="tm-total ${cls}"><b style="${fitted(figure, 22)}" data-count="${v}" data-pre="${sign}">${figure}</b><small>${esc(name)}</small></p>`;
    };
    return screen('lines', head(x, 'git diff --shortstat', esc(x.t('tm.lines.h')))
      + `<div class="tm-totals tm-in" style="--i:3">${sum('a', '+', x.t('s.lines.added'), a)}${sum('d', '−', x.t('s.lines.deleted'), d)}</div>`
      + `<div class="tm-wall tm-in" style="--i:5" aria-hidden="true">${wall}</div>`
      + `<div class="tm-facts tm-in" style="--i:8"><p>${esc(x.t('s.lines.net'))} ${mark(signed(x, x.s['volume.net']))}</p>${more(x, 'lines', 9)}</div>`);
  },

  words: (x) => {
    const w = x.s['text.words']; const top = w[0] as { word: string; count: number }; const max = Math.max(1, top.count);
    const rest = w.slice(1, 13).map((v, i) => `<li style="--i:${i}"><button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}"><span class="tm-val">${x.n(v.count)}</span><span class="tm-w" style="--s:${(v.count / max).toFixed(3)}" title="${esc(v.word)}">${esc(v.word)}</span></button></li>`).join('');
    return screen('words', head(x, 'git log --format=%s | uniq -c', `${esc(x.t('s.words.l1'))} ${esc(x.t('tm.words.year'))}`)
      + `<div class="tm-top tm-in" style="--i:3" data-rove><button type="button" data-d="word:${esc(top.word)}" style="${fitted(top.word + '_', 30)}" aria-label="${esc(`${top.word} · ${x.t('s.words.times', { n: top.count })}`)}"><span>${esc(top.word)}</span><i class="tm-cur"></i></button><p>${esc(x.t('s.words.times', { n: top.count }))}</p></div>`
      + (rest ? `<ul class="tm-list" data-rove>${rest}</ul>` : ''));
  },

  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0;
    const share = g + r ? Math.round((g / (g + r)) * 100) : 50;
    const title = g === r ? esc(x.t('tm.reviews.even')) : g > r ? `${esc(x.t('s.reviews.more1'))} ${mark(esc(x.t('s.reviews.more2')))}` : `${esc(x.t('s.reviews.less1'))} ${mark(esc(x.t('s.reviews.less2')))}`;
    const side = (cls: string, arrow: string, v: number, name: string, i: number) => `<button type="button" class="tm-side ${cls} tm-in" style="--i:${i}" data-d="reviews" aria-label="${esc(`${x.n(v)} ${name}`)}"><span class="tm-arrow" aria-hidden="true">${arrow}</span><b style="${fitted(x.n(v), 30)}" data-count="${v}">${x.n(v)}</b><span>${esc(name)}</span></button>`;
    const first = x.s['collab.avgFirstReviewHours'];
    return screen('reviews', head(x, 'git review --summary', title)
      + `<div class="tm-sides" data-rove>${side('out', '──▶', g, x.t('s.reviews.given'), 3)}${side('in', '◀──', r, x.t('s.reviews.received'), 4)}</div>`
      + `<div class="tm-tug tm-in" style="--i:5" aria-hidden="true"><i style="--w:${Math.max(3, Math.min(97, share))}"></i><span></span></div>`
      + (first !== null ? `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.reviews.first'))} ${mark(esc(x.t('u.hours', { v: x.d(first) })))}</p>` : ''));
  },

  pipes: (x) => {
    const pct = Math.round(x.s['delivery.successPct'] as number); const n = x.s['delivery.pipelines'] as number;
    const CELLS = 60; const bad = pct >= 100 ? 0 : Math.max(1, Math.round(((100 - pct) / 100) * CELLS));
    const failed = new Set(Array.from({ length: bad }, (_, k) => Math.floor(((k + 0.6) * CELLS) / bad)));
    const run = Array.from({ length: CELLS }, (_, i) => `<i class="${failed.has(i) ? 'f' : 'p'}" style="--i:${i}">${failed.has(i) ? '✗' : '✓'}</i>`).join('');
    const total = x.t('s.pipes.total', { n });
    return screen('pipes', head(x, 'ci status --year', esc(x.t('tm.pipes.h')))
      + `<div class="tm-pct">${blocks(`${pct}%`)}<p class="tm-unit">${esc(x.t('s.pipes.say'))}</p></div>`
      + `<div class="tm-panel tm-run"><p class="tm-tab" aria-hidden="true">${esc(x.t('tm.pipes.tab'))}</p><div aria-hidden="true">${run}</div></div>`
      + `<div class="tm-facts tm-in" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="tm-more" data-d="pipes">[ ${esc(total)} ]</button>` : `<p>${esc(total)}</p>`}${x.s['delivery.fixed'] ? `<p>${esc(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] as number }))}</p>` : ''}</div>`);
  },

  net: (x) => {
    const people = collaborators(x);
    const rows = people.map((p, i) => {
      const far = 1 - p.closeness; const signal = Math.max(1, Math.min(4, Math.round(p.closeness * 4)));
      return `<li style="--i:${i};--far:${far.toFixed(3)};--near:${p.closeness.toFixed(3)}"><span class="tm-wire" aria-hidden="true"><span><i></i></span></span><button type="button" class="tm-proc" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${x.t('u.interactions', { n: p.count })}`)}"><span class="tm-sig s${signal}" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b title="${esc(p.login)}">${esc(p.login)}</b><span>${esc(x.t('u.interactions', { n: p.count }))}</span></button></li>`;
    }).join('');
    return screen('net', head(x, 'pstree --by-ping', esc(x.t('s.net.say')))
      + `<div class="tm-procs"><p class="tm-me">${esc(x.t('s.net.me'))}<small>${esc(x.name)}</small></p><ul data-rove>${rows}</ul></div>`
      + `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('tm.net.foot'))}</p>`);
  },

  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const p1 = x.t(g.until ? 's.growth.p1' : 's.growth.h1'); const p2 = x.t(g.until ? 's.growth.p2' : 's.growth.h2');
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number, lowerBetter = false) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1); const delta = a ? Math.round(((b - a) / a) * 100) : 0; const good = lowerBetter ? b <= a : b >= a;
      const same = a === b || (!!a && !delta);
      const change = same ? `= ${x.t('jx.same')}` : `${b > a ? '▲ +' : '▼ −'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      const col = (part: string, v: number, k: number) => `<span class="tm-half g${k}"><span class="tm-col2"><i style="--h:${Math.max(6, Math.round((v / max) * 100))};--i:${i * 2 + k}"></i></span><b>${x.d(v)}${esc(unit)}</b><small>${esc(part)}</small></span>`;
      return `<li class="tm-in" style="--i:${i + 2}"><button type="button" data-d="growth:${id}" aria-label="${esc(`${name}: ${x.d(a)}${unit} → ${x.d(b)}${unit}`)}"><span class="tm-name">${esc(name)}</span>${col(p1, a, 1)}${col(p2, b, 2)}<span class="tm-delta ${good ? 'up' : 'down'}">${esc(change)}</span></button></li>`;
    };
    return screen('growth', head(x, 'diff first_half second_half', `${esc(x.t('s.growth.l1'))} ${mark(esc(x.t('s.growth.l2')))}`)
      + `<ul class="tm-cmp" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1, true)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul>`
      + (g.until ? `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>` : ''));
  },

  badges: (x) => {
    const earned = x.b.profile.badges; const locked = lockedBadges(x);
    const tile = (e: EarnedBadge | LockedBadge, name: string, i: number, lock: boolean) => {
      const m = badgeArt(x, e, name, lock);
      return `<button type="button" class="tm-bd${lock ? ' lock' : ''}" style="--i:${i}" data-d="badge:${esc(e.id)}">${m.cls ? `<span class="tm-mark${m.cls}"${m.attr}>${m.inner}</span>` : m.inner}<span>${esc(name)}</span></button>`;
    };
    const total = earned.length + locked.length;
    const size = total <= 9 ? 's' : total <= 18 ? 'm' : total <= 28 ? 'l' : 'xl';
    const title = earned.length ? `${esc(x.t('s.badges.l1'))} ${mark(esc(x.t('s.badges.l2', { n: earned.length })))}` : esc(x.t('tm.badges.none'));
    return screen('badges', head(x, 'ls -a ~/badges', title)
      + `<div class="tm-shelf" data-size="${size}" data-rove>${earned.map((e, i) => tile(e, label(x, 'badge.' + e.id, e.id), i, false)).join('')}${locked.map((e, i) => tile(e, badgeName(x, e), earned.length + i, true)).join('')}</div>`
      + `<p class="tm-foot tm-in" style="--i:9">${esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`);
  },

  print: (x) => {
    const total = x.s['volume.commits'];
    const each = Math.max(1, Math.ceil(x.s['volume.monthly'].reduce((t, m) => t + m.commits, 0) / 1400));
    const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
    const runs = periodMonths(x.b).map((ym) => ({ ym, v: by.get(ym) ?? 0, cells: Math.ceil((by.get(ym) ?? 0) / each) })).filter((r) => r.cells > 0);
    const cells = runs.reduce((t, r) => t + r.cells, 0);
    // Every commit of the year, in order, filling the sheet like a dump of memory; the tone changes with the month.
    const dump = (ratio: number, cls: string) => {
      const cols = Math.max(12, Math.ceil(Math.sqrt(cells * ratio))); const lines = Math.max(Math.ceil(cells / cols), Math.ceil(cols / ratio));
      let at = 0;
      const groups = runs.map((r, k) => {
        let squares = '';
        for (let i = 0; i < r.cells; i++, at++) squares += `<rect x="${at % cols}" y="${Math.floor(at / cols)}" width=".8" height=".8"/>`;
        return `<g class="m${k % 2}" style="--i:${k}" data-d="month:${r.ym}" aria-label="${esc(`${monthName(x.locale, r.ym)} · ${x.t('u.commits', { n: r.v })}`)}">${squares}</g>`;
      }).join('');
      return `<div class="${cls}" data-rove><svg viewBox="0 0 ${cols - 0.2} ${lines - 0.2}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="${esc(x.t('tm.print.alt'))}">${groups}</svg></div>`;
    };
    const ends = runs.length ? `<p class="tm-span" aria-hidden="true"><span>▸ ${esc(monthName(x.locale, (runs[0] as { ym: string }).ym))}</span><span>${esc(monthName(x.locale, (runs[runs.length - 1] as { ym: string }).ym))} ◂</span></p>` : '';
    return screen('print', head(x, 'lpr year.log', `${mark(esc(x.t('u.commits', { n: total })))} ${esc(x.t('tm.print.h'))}`)
      + `<div class="tm-sheet">${dump(0.95, 'tm-dump n')}${dump(2.6, 'tm-dump w')}</div>${ends}`
      + `<p class="tm-foot tm-in" style="--i:8">${esc(each === 1 ? x.t('tm.print.foot1') : x.t('tm.print.footN', { k: x.n(each) }))}</p>`);
  },

  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id);
    const mod = x.b.profile.modifier ? label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '';
    const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
    return screen('arch', `<header class="tm-head">${cmd(x, 'whoami')}<p class="tm-you tm-in" style="--i:2">${esc(x.t('s.archetype.you'))}</p><h4 class="tm-whoname tm-in" style="--i:4;--len:${longest}">${esc(name)}</h4>${mod ? `<p class="tm-mod tm-in" style="--i:6">${esc(mod)}</p>` : ''}</header>`
      + `<div class="tm-portrait"><button type="button" class="fig" aria-label="${esc(name)}">${archetypeArt(x, name)}</button></div>`
      + `<div class="tm-traits" data-rove>${traits(x.s).map(([id, v], i) => `<button type="button" class="tm-trait" data-d="trait:${esc(id)}"><span>${esc(x.t('trait.' + id))}</span><span class="tm-track"><i style="--w:${v};--i:${i}"></i></span><b>${v}</b></button>`).join('')}</div>`);
  },

  share: (x) => {
    const a = x.b.profile.archetype;
    const name = a ? label(x, 'archetype.' + a.id, a.id) + (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '') : '';
    const fact = (k: string, v: string, i: number) => `<div class="tm-in" style="--i:${i}"><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
    return screen('share', head(x, 'exit', `${esc(x.t('s.share.l1'))} ${esc(x.t('s.share.l2'))}`)
      + `<div class="tm-card"><p class="tm-who">${esc(x.name)}</p><div class="tm-yr">${blocks(x.b.period.label)}</div><dl>${fact(x.t('s.share.commits'), x.n(x.s['volume.commits']), 3)}${fact(x.t('s.share.days'), x.n(x.s['volume.activeDays']), 4)}${name ? fact(x.t('s.share.arch'), esc(name), 5) : ''}</dl></div>`
      + `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('tm.share.done'))}<i class="tm-cur"></i></p>`);
  },
};
export default screens;
