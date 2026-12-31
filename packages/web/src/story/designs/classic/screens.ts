/** The first design: the screens as the site has always had them. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import { esc, odo, rv } from '../../util';
import { A, V, B, hl, dd, more, calendarHtml, clockHtml, chronoKind, waffle, netHtml, tl, traits, badgeCells, badgeSize, addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor, archetypeArt } from '../../screens/parts';
import { tapVars } from '../../screens';

const screens: DesignModule['screens'] = {
  open: (x) => A(`<p class="k fi">${esc(x.t('s.open.k', { name: x.name }))}</p><h4 class="mega">${rv(esc(x.t('s.open.l1')), 0)}${rv(esc(x.t('s.open.l2')), 1)}${rv(hl(esc(x.t('s.open.l3'))), 2)}</h4>`) + V(`<svg class="ring" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="rc" d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0"/></defs><text textLength="500" lengthAdjust="spacing"><textPath href="#rc">${esc((x.name + ' · ' + x.b.period.label + ' · GIT WRAPPED · ').toUpperCase())}</textPath></text></svg><p class="ringc" aria-hidden="true"><span class="year-mark">${esc(x.b.period.label)}</span></p>`) + B(`<p class="foot fi" data-more style="--i:6"><span class="on-tap">${esc(x.t('s.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('s.open.footSide'))}</span></p>`),
  commits: (x) => {
    const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits])); const vals = months.map((m) => by.get(m) ?? 0); const max = Math.max(1, ...vals);
    const bars = months.map((m, i) => {
      const v = vals[i] as number; const st = `style="--h:${Math.max(3, Math.round((v / max) * 100))}%;--i:${i}"`;
      return v > 0
        ? `<button type="button" class="${v === max ? 'pk cue' : ''}" ${st} data-d="month:${m}" data-m="${esc(monthName(x.locale, m))}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}"></button>`
        : `<i ${st} data-m="${esc(monthName(x.locale, m))}"></i>`;
    }).join('');
    return A(`<p class="k fi">${esc(x.t('s.commits.k'))}</p><p class="say">${rv(esc(x.t('s.commits.say')), 0)}</p><div class="huge" data-replay style="font-size:30cqw">${odo(x.s['volume.commits'], x.n)}</div><p class="unit">${rv(esc(x.t('u.commitsWord')), 1)}</p>`)
      + V(`<div class="mchart"><svg class="mline" aria-hidden="true">${vals.slice(1).map((v, i) => { const at = (n: number) => `${100 - Math.max(3, Math.round((n / max) * 100))}%`; const x = (n: number) => `${(((n + 0.5) / vals.length) * 100).toFixed(2)}%`; return `<line x1="${x(i)}" y1="${at(vals[i] as number)}" x2="${x(i + 1)}" y2="${at(v)}"/>`; }).join('')}</svg><div class="mbars" data-rove>${bars}</div></div><div class="mlab">${months.map((m) => `<span>${esc(monthName(x.locale, m).slice(0, 1).toUpperCase())}</span>`).join('')}</div><div class="pillrow fi" style="--i:7">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span>${more(x, 'commits', 8, true)}</div>`);
  },
  lines: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const pct = a ? Math.min(100, Math.round((d / a) * 100)) : 0;
    return A(`<p class="k fi">${esc(x.t('s.lines.k'))}</p><p class="say">${rv(esc(x.t('s.lines.say')), 0)}</p>`)
      + V(`<div class="vs${Math.max(x.n(a).length, x.n(d).length) > 7 ? ' long' : ''}"><div><small>${esc(x.t('s.lines.added'))}</small><b data-count="${a}" data-pre="+">+${x.n(a)}</b><div class="vb"><i style="--h:100%;--c:var(--hi);--i:0"></i></div></div><div><small>${esc(x.t('s.lines.deleted'))}</small><b data-count="${d}" data-pre="−">−${x.n(d)}</b><div class="vb"><i style="--h:${Math.max(4, pct)}%;--c:var(--lo);--i:1"></i></div></div></div>`)
      + B(`${more(x, 'lines', 7)}<p class="foot fi" style="--i:8">${esc(x.t('s.lines.net'))} ${hl(`${x.s['volume.net'] >= 0 ? '+' : '−'}${x.n(Math.abs(x.s['volume.net']))}`)}</p>`);
  },
  calendar: (x) => {
    const bz = x.s['calendar.busiest'];
    return A(`<p class="k fi">${esc(x.t('s.calendar.k'))}</p><p class="say">${rv(esc(x.t('s.calendar.say')), 0)}</p>`)
      + V(`<div class="months" data-rove>${calendarHtml(x)}</div>`)
      + B(`<p class="foot fi" style="--i:9">${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}${bz ? `<br>${esc(x.t('s.calendar.busiest'))} ${hl(`${esc(dayLabel(x.locale, bz.date))} · ${esc(x.t('u.commits', { n: bz.commits }))}`)}` : ''}</p>`);
  },
  streak: (x) => {
    const n = x.s['streak.longest']; const { first, before } = streakDots(n);
    let dots = ''; const st0 = x.s['streak.start']; for (let i = first; i <= n; i++) { const day = st0 ? addDays(st0, i - 1) : ''; dots += st0 && (x.s['calendar.days'][day] ?? 0) > 0 ? `<button type="button" style="--i:${i - before}"${i === n ? ' class="hot"' : ''} data-d="day:${day}" aria-label="${esc(`${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: x.s['calendar.days'][day] ?? 0 })}`)}">${x.n(i)}</button>` : `<i style="--i:${i - before}"${i === n ? ' class="hot"' : ''}>${x.n(i)}</i>`; }
    const range = x.s['streak.start'] && x.s['streak.end'] ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return A(`<p class="k fi">${esc(x.t('s.streak.k'))}</p><div class="huge" style="font-size:42cqw"><span data-count="${n}">${x.n(n)}</span></div><p class="unit" style="color:var(--hi)">${rv(esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days')), 1)}</p>`)
      + V(`${before ? `<p class="sbefore fi">${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}<div class="streak" data-rove>${dots}</div>`)
      + B(`${more(x, 'streak', 7)}<p class="foot fi" style="--i:8">${esc(range)}</p>`);
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    return A(`<p class="k fi">${esc(x.t('s.biggest.k'))}</p><p class="say">${rv(esc(x.t('s.biggest.l1')), 0)}${rv(esc(x.t('s.biggest.l2')), 1)}</p>`)
      + V(`<div class="term"${dd(x, 'commit:biggest')}>${tl(esc(`$ git show --stat ${g.sha}`), 0, 'p')}${tl(esc(g.message), 1)}${tl(esc(g.repo), 2)}${tl(esc(`${g.files} ${x.t('u.files')}, `) + `<span class="a">+${x.n(g.additions)}</span> <span class="d">−${x.n(g.deletions)}</span>`, 3)}</div>`)
      + B(`<div class="duo"><div><b class="hl" data-count="${g.additions}" data-pre="+">+${x.n(g.additions)}</b><span>${esc(x.t('s.lines.added'))}</span></div><div><b data-count="${g.files}">${x.n(g.files)}</b><span>${esc(x.t('u.filesTouched'))}</span></div></div><p class="foot fi" style="--i:6">${esc(dayLabel(x.locale, g.date))}</p>`);
  },
  clock: (x) => A(`<p class="k fi">${esc(x.t('s.clock.k'))}</p><p class="say">${rv(esc(x.t('s.clock.l1')), 0)}${rv(esc(x.t('s.clock.l2', { h: `${x.s['rhythm.peakHour']}:00` })), 1)}</p>`) + V(`<div class="dial">${clockHtml(x)}</div>`) + B(`<p class="foot fi" style="--i:8">${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</p>`),
  chrono: (x) => {
    const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
    return A(`<p class="k fi">${esc(x.t('s.chrono.k'))}</p><p class="h2">${rv(esc(x.t('s.chrono.l1')), 0)}${rv(hl(esc(x.t('s.chrono.' + kind))), 1)}</p>`)
      + V(`<svg class="gauge" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}"><defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" style="stop-color:var(--g1,var(--lemon))"/><stop offset=".55" style="stop-color:var(--g2,var(--pink))"/><stop offset="1" style="stop-color:var(--g3,var(--blue))"/></linearGradient></defs><path class="arc" pathLength="1" d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#gg)" stroke-width="14" stroke-linecap="round"/><g class="needle" data-angle="${angle}" style="--a:${angle}deg"><line x1="100" y1="100" x2="100" y2="34" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="100" r="6" fill="currentColor"/></g><text x="14" y="116">${esc(x.t('s.chrono.endLark').toUpperCase())}</text><text x="186" y="116" text-anchor="end">${esc(x.t('s.chrono.endOwl').toUpperCase())}</text></svg><p class="ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p>`)
      + B(`<div class="duo"><div><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></div><div><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></div></div>`);
  },
  words: (x) => {
    const w = x.s['text.words']; const max = Math.max(1, ...w.map((v) => v.count)); const top = w[0] as { word: string; count: number };
    const cloud = w.map((v, i) => `<button type="button" style="--s:${(3.4 + Math.pow(v.count / max, 0.8) * 10.6).toFixed(1)}cqw;--i:${i}" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">${esc(v.word)}</button>`).join('');
    return A(`<p class="k fi">${esc(x.t('s.words.k'))}</p><p class="say">${rv(esc(x.t('s.words.l1')), 0)}${rv(esc(x.t('s.words.l2')) + ' ' + hl(esc(top.word)), 1)}</p>`)
      + V(`<div class="cloud" data-rove>${cloud}</div>`)
      + B(`<p class="foot fi" style="--i:9">${esc(x.t('s.words.times', { n: top.count }))}</p>`);
  },
  languages: (x) => {
    const w = waffle(x); const top = x.s['code.languages'][0] as { name: string };
    return A(`<p class="k fi">${esc(x.t('s.languages.k'))}</p><p class="say">${rv(esc(x.t('s.languages.l1')), 0)}${rv(esc(x.t('s.languages.l2')) + ' ' + hl(esc(top.name)), 1)}</p>`)
      + V(`<div class="waffle">${w.cells}</div>`)
      + B(`<div class="leg" data-rove>${w.legend}</div>${x.s['code.languagesEstimated'] ? `<p class="foot est" style="margin-top:3cqw;font-size:2.8cqw;opacity:.7">${esc(x.t('s.languages.estimated'))}</p>` : ''}`);
  },
  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...r.map((v) => v.commits));
    return A(`<p class="k fi">${esc(x.t('s.repos.k'))}</p><p class="say">${rv(esc(x.t('s.repos.l1')), 0)}${rv(esc(x.t('s.repos.l2')), 1)}</p>`)
      + V(`<ol class="rank" data-rove>${r.map((v, i) => `<li style="--i:${i};--w:${Math.round((v.commits / max) * 100)}%"><button type="button" class="rk" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}"><span class="n">${i + 1}</span><b title="${esc(v.name)}">${esc(v.name)}</b><em>${x.n(v.commits)}</em><span class="t"><i style="--w:${Math.round((v.commits / max) * 100)}%;--i:${i}"></i></span></button></li>`).join('')}</ol>`);
  },
  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number; const bad = Math.max(0, Math.min(10, Math.round(((100 - pct) / 100) * 30)));
    const badIdx = new Set<number>(); for (let k = 0; k < bad; k++) badIdx.add(3 + k * 5);
    let dots = ''; for (let i = 0; i < 30; i++) dots += `<i${badIdx.has(i) ? ' class="bad"' : ''} style="--i:${i}"></i>`;
    return A(`<p class="k fi">${esc(x.t('s.pipes.k'))}</p><div class="huge" style="font-size:36cqw"><span class="hl" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</span></div><p class="say">${rv(esc(x.t('s.pipes.say')), 0)}</p>`)
      + V(`<div class="pipes">${dots}</div><div class="pillrow fi" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes"><span>${esc(x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number }))}</span></button>` : `<span>${esc(x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number }))}</span>`}${x.s['delivery.fixed'] ? `<span>${esc(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] }))}</span>` : ''}</div>`);
  },
  net: (x) => {
    const n = x.s['collab.network'] ?? []; const names = n.slice(0, 2).map((v) => hl(esc(v.login))).join(` ${esc(x.t('u.and'))} `);
    return A(`<p class="k fi">${esc(x.t('s.net.k'))}</p><p class="say">${rv(esc(x.t('s.net.say')), 0)}</p>`) + V(netHtml(x)) + B(`<p class="foot fi" style="--i:8">${esc(x.t('s.net.closest'))} ${names}</p>`);
  },
  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0; const more = g >= r;
    return A(`<p class="k fi">${esc(x.t('s.reviews.k'))}</p><p class="say">${rv(esc(x.t(more ? 's.reviews.more1' : 's.reviews.less1')), 0)}${rv(esc(x.t(more ? 's.reviews.more2' : 's.reviews.less2')), 1)}</p>`)
      + V(`<div class="venn" data-rove><div class="c c1" style="--i:0"${dd(x, 'reviews')}><div><b data-count="${g}">${x.n(g)}</b><span>${esc(x.t('s.reviews.given'))}</span></div></div><div class="c c2" style="--i:1"${dd(x, 'reviews')}><div><b data-count="${r}">${x.n(r)}</b><span>${esc(x.t('s.reviews.received'))}</span></div></div></div>`)
      + B(x.s['collab.avgFirstReviewHours'] !== null ? `<p class="foot fi" style="--i:8">${esc(x.t('s.reviews.first'))} ${hl(esc(x.t('u.hours', { v: x.d(x.s['collab.avgFirstReviewHours'] as number) })))}</p>` : '');
  },
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const row = (id: string, label: string, a: number | null, b: number | null, unit: string, lowerBetter = false) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1); const delta = a ? Math.round(((b - a) / a) * 100) : 0; const good = lowerBetter ? delta <= 0 : delta >= 0;
      return `<li><button type="button" class="grb" data-d="growth:${id}" aria-label="${esc(label)}"><span class="gh"><span class="gp">${esc(label)}</span><b style="${good ? '' : 'color:var(--bad)'}">${delta === 0 ? esc(x.t('jx.same')) : `${delta > 0 ? '+' : '−'}${x.n(Math.abs(delta))} %`}</b></span><span class="r"><span>${esc(x.t(g.until ? 's.growth.p1' : 's.growth.h1'))}</span><span class="t"><i style="--w:${Math.round((a / max) * 100)}%;--c:color-mix(in srgb,var(--fgc) 45%,transparent);--i:0"></i></span><span>${x.n(a)}${esc(unit)}</span></span><span class="r"><span>${esc(x.t(g.until ? 's.growth.p2' : 's.growth.h2'))}</span><span class="t"><i style="--w:${Math.round((b / max) * 100)}%;--c:var(--hi);--i:1"></i></span><span>${x.n(b)}${esc(unit)}</span></span></button></li>`;
    };
    return A(`<p class="k fi">${esc(x.t('s.growth.k'))}</p><p class="say">${rv(esc(x.t('s.growth.l1')), 0)}${rv(esc(x.t('s.growth.l2')), 1)}</p>`)
      + V(`<ul class="gr" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '')}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '')}</ul>`)
      + B(g.until ? `<p class="foot fi" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>` : '');
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    return A(`<p class="k fi">${esc(x.t('s.archetype.k'))}</p><p class="say">${rv(esc(x.t('s.archetype.you')), 0)}</p><p class="arch">${rv(esc(label(x, 'archetype.' + a.id, a.id)), 1)}</p>${x.b.profile.modifier ? `<p class="say" style="margin-top:1cqw;color:var(--hi)">${rv(esc(label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier)), 2)}</p>` : ''}`)
      + V(`<button type="button" class="fig" aria-label="${esc(label(x, 'archetype.' + a.id, a.id))}">${archetypeArt(x, label(x, 'archetype.' + a.id, a.id))}</button><div class="traits" data-rove>${traits(x.s).map((tr, i) => `<button type="button" class="trait" data-d="trait:${tr[0]}"><span>${esc(x.t('trait.' + tr[0]))}</span><b>${tr[1]}</b><span class="t"><i style="--w:${tr[1]}%;--i:${i}"></i></span></button>`).join('')}</div>`);
  },
  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x);
    return A(`<p class="k fi">${esc(x.t('s.badges.k'))}</p><p class="say">${rv(esc(x.t('s.badges.l1')), 0)}${rv(esc(x.t('s.badges.l2', { n: earned })), 1)}</p>`)
      + V(`<div class="badges" data-rove data-size="${badgeSize(cells.length)}">${cells.join('')}</div>`)
      + B(`<p class="foot fi" style="--i:9">${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`);
  },
  print: (x) => A(`<p class="k fi">${esc(x.t('s.print.k'))}</p><p class="say">${rv(esc(x.t('s.print.l1', { n: x.n(x.s['volume.commits']) })), 0)}${rv(esc(x.t('s.print.l2')), 1)}</p>`) + V(`<canvas class="print" data-drag aria-label="${esc(x.t('s.print.alt'))}"></canvas>`) + B(`<p class="foot fi" style="--i:7">${esc(x.t('s.print.foot'))}</p>`),
  share: (x) => {
    const a = x.b.profile.archetype; const name = a ? label(x, 'archetype.' + a.id, a.id) + (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '') : '';
    return `<canvas class="conf" aria-hidden="true"></canvas>` + A(`<p class="k fi">${esc(x.t('s.share.k'))}</p><p class="h2">${rv(esc(x.t('s.share.l1')), 0)}${rv(hl(esc(x.t('s.share.l2'))), 1)}</p>`)
      + V(`<div class="cards"><div class="sc sc1"><small>${esc(x.t('s.share.commits'))}</small><b>${x.n(x.s['volume.commits'])}</b></div><div class="sc sc2"><small>${esc(x.t('s.share.days'))}</small><b>${x.n(x.s['volume.activeDays'])}</b></div>${name ? `<div class="sc sc3"><small>${esc(x.t('s.share.arch'))}</small><b>${esc(name)}</b></div>` : ''}</div>`);
  },
};
export default screens;
