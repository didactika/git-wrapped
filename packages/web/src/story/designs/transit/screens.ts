/** Transit: every screen is a piece of a transport network (map, departure board, ticket, timetable, platform sign). */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import type { Ctx } from '../../ctx';
import { esc, hashStr, icon, rng } from '../../util';
import { A, B, V, addDays, badgeName, badgeSize, chronoKind, collaborators, dayLabel, dd, label, lockedBadges, monthName, more, periodMonths, streakDots, traits, viewFor, archetypeArt, badgeArt } from '../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { tapVars } from '../../screens';

/** A key of this design with a form of its own for exactly one. */
const pl = (x: Ctx, key: string, n: number, vars: Record<string, string | number> = {}): string => x.t(n === 1 ? `${key}1` : key, { n: x.n(n), ...vars });
const t = (x: Ctx, key: string, vars?: Record<string, string | number>): string => esc(x.t(key, vars));
/** The wayfinding strip that opens each screen: a line bullet with an arrow, and the name of the service. */
const kick = (x: Ctx, key: string): string => `<p class="tr-kick tr-in"><span class="tr-arrow" aria-hidden="true"></span><span>${t(x, key)}</span></p>`;
const head = (text: string, i = 1): string => `<p class="tr-h tr-in" style="--i:${i}">${text}</p>`;
const note = (text: string, i = 6, cls = ''): string => `<p class="tr-note tr-in ${cls}" style="--i:${i}">${text}</p>`;
/** A drawing that keeps its ratio inside whatever room the screen leaves. */
const fit = (ratio: number, cls: string, inner: string, attrs = ''): string => `<div class="tr-fit"><div class="tr-box ${cls}" style="--r:${ratio.toFixed(4)}"${attrs}>${inner}</div></div>`;
/** Split-flap tiles for a short string. */
const flaps = (text: string, cls = ''): string => `<span class="tr-flaps ${cls}" role="img" aria-label="${esc(text)}">${[...text].map((c, i) => `<i class="${/[0-9]/.test(c) ? '' : 'sep'}" style="--i:${i}" aria-hidden="true">${c.trim() ? esc(c) : '&#160;'}</i>`).join('')}</span>`;
/** Size class of a figure by its number of characters. */
const len = (s: string): string => (s.length > 11 ? 'xl' : s.length > 8 ? 'l' : s.length > 5 ? 'm' : 's');
const pct = (v: number): string => `${v.toFixed(2)}%`;

/** A star of lines behind the opening: decoration, the same for everybody. */
const COVER = [
  ['c2', 'M-6 22H24L50 48V70L68 88H106'], ['c3', 'M12 -6V30L36 54H62L84 32V-6'], ['c6', 'M-6 74H20L44 50H70L106 14'],
  ['c4', 'M30 106V84L52 62H106'], ['c5', 'M-6 46H14L32 64V106'],
] as const;
const coverStops = [[24, 22], [50, 58], [12, 18], [36, 54], [84, 32], [20, 74], [70, 50], [52, 62], [30, 90], [14, 46], [32, 70], [68, 88], [86, 34], [84, 62]] as const;

function coverMap(): string {
  return `<svg class="tr-cover" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${COVER.map(([c, d], i) => `<path class="ln ${c} tr-fade" style="--i:${i}" d="${d}"/>`).join('')}${coverStops.map(([cx, cy], i) => `<circle class="st tr-dot" style="--i:${i}" cx="${cx}" cy="${cy}" r="1.5"/>`).join('')}</svg>`;
}

/** A name too long for two rows of a phone keeps its two ends there, which tell it apart; a wide stage has room for all of it. */
const ends = (name: string): string => (name.length > 22 ? `<span class="whole">${esc(name)}</span><span class="cut">${esc(`${name.slice(0, 9)}…${name.slice(-9)}`)}</span>` : esc(name));
/** The repositories as lines from one interchange: past the boundary, the length of each is its commits. */
function repoMap(x: Ctx): string {
  const r = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...r.map((v) => v.commits));
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => max / s <= 12) ?? Math.ceil(max / 12);
  const zone = 34;
  // Two drawings of the same network: upright, and wider with longer lines for a landscape stage.
  const draw = (cls: string, W: number, row: number) => {
    const H = r.length * row + 4; const mid = H / 2; const run = W - zone - 9;
    let art = '';
    r.forEach((v, i) => {
      const y = row - 5 + i * row; const y0 = mid + (i - (r.length - 1) / 2) * 3.6; const dy = Math.abs(y - y0);
      const end = zone + 3 + (v.commits / max) * run; const bend = zone - 2 - dy;
      const d = `M8 ${y0.toFixed(1)}H${Math.max(9, bend).toFixed(1)}L${zone - 2} ${y}H${end.toFixed(1)}`;
      let stops = '';
      for (let k = 1; k * step < v.commits; k++) stops += `<path class="tick" d="M${(zone + 3 + ((k * step) / max) * run).toFixed(2)} ${y - 1.4}v2.8"/>`;
      art += `<g class="c${i + 1} tr-grow" style="--i:${i}"><path class="ln" d="${d}"/>${stops}<circle class="end" cx="${end.toFixed(2)}" cy="${y}" r="2.6"/></g>`;
    });
    const hub = `<rect class="hub" x="3.5" y="${(mid - r.length * 1.8 - 2).toFixed(1)}" width="9" height="${(r.length * 3.6 + 4).toFixed(1)}" rx="4.5"/>`;
    return { H, svg: `<svg class="${cls}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="zone" d="M${zone} 3V${H - 2}"/>${art}${hub}</svg>` };
  };
  const tall = draw('tall', 100, 22); const flat = draw('flat', 150, 20);
  const labels = r.map((v, i) => {
    const vars = `--i:${i};--t:${pct(((1 + i * 22) / tall.H) * 100)};--h:${pct((12.4 / tall.H) * 100)};--tw:${pct(((0.2 + i * 20) / flat.H) * 100)};--hw:${pct((11.6 / flat.H) * 100)}`;
    return `<button type="button" class="tr-line c${i + 1} tr-in" style="${vars}" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}"><span class="num" aria-hidden="true">${i + 1}</span><b title="${esc(v.name)}">${ends(v.name)}</b><em>${x.n(v.commits)}</em></button>`;
  }).join('');
  return `<div class="tr-fit"><div class="tr-box tr-map" style="--r:${(100 / tall.H).toFixed(4)};--rw:${(150 / flat.H).toFixed(4)}" data-rove>${tall.svg}${flat.svg}${labels}</div></div>` + note(pl(x, 'tr.repos.scale', step), 8, 'tr-legend');
}

/** One long line across the stage, with a stop for each day of the longest streak. */
function crossing(x: Ctx): string {
  const n = x.s['streak.longest']; const { first } = streakDots(n); const count = n - first + 1;
  // Upright for a phone, lying down for a wide stage: the same line with its bends at 45 degrees.
  const tall: [number, number][] = [[10, 120], [40, 120], [82, 78], [82, 62], [50, 30], [50, 12], [92, 12]];
  const flat: [number, number][] = [[8, 80], [44, 80], [86, 38], [108, 38], [134, 12], [152, 12]];
  const along = (pts: [number, number][], f: number): [number, number, number, number] => {
    const lengths = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]));
    let want = f * lengths.reduce((a, b) => a + b, 0); let i = 0;
    while (i < lengths.length - 1 && want > lengths[i]!) want -= lengths[i++]!;
    const u = want / lengths[i]!; const dx = pts[i + 1]![0] - pts[i]![0]; const dy = pts[i + 1]![1] - pts[i]![1];
    // The last two say where a number goes: beside the line, on the right hand of who travels it.
    return [pts[i]![0] + u * dx, pts[i]![1] + u * dy, -dy / lengths[i]!, dx / lengths[i]!];
  };
  const path = (cls: string, w: number, h: number, pts: [number, number][]) => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="ln c1 tr-fade" d="M${pts.map((p) => p.join(' ')).join('L')}"/></svg>`;
  const st = x.s['streak.start'];
  let dots = '';
  for (let k = 0; k < count; k++) {
    const i = first + k; const f = count > 1 ? k / (count - 1) : 1;
    const [px, py, nx, ny] = along(tall, f); const [qx, qy, mx, my] = along(flat, f);
    const day = st ? addDays(st, i - 1) : ''; const c = x.s['calendar.days'][day] ?? 0;
    const end = k === 0 || k === count - 1;
    const cls = `tr-stop tr-pop${k === count - 1 ? ' last' : k === 0 ? ' first' : ''}`;
    const style = `style="--i:${k};--x:${pct(px)};--y:${pct((py / 132) * 100)};--xw:${pct((qx / 160) * 100)};--yw:${pct((qy / 92) * 100)};--nx:${nx.toFixed(2)};--ny:${ny.toFixed(2)};--mx:${mx.toFixed(2)};--my:${my.toFixed(2)}"`;
    // The ends and every seventh day are numbered; every day is a stop.
    const mark = end || (i % 7 === 0 && k > 2 && k < count - 3) ? `<span>${x.n(i)}</span>` : '';
    dots += day && c > 0
      ? `<button type="button" class="${cls}" ${style} data-d="day:${day}" aria-label="${esc(`${x.n(i)} · ${dayLabel(x.locale, day)} · ${x.t('u.commits', { n: c })}`)}">${mark}</button>`
      : `<i class="${cls}" ${style}>${mark}</i>`;
  }
  return `<div class="tr-fit"><div class="tr-box tr-map tr-cross" style="--r:${(100 / 132).toFixed(4)};--rw:${(160 / 92).toFixed(4)}" data-rove>${path('tall', 100, 132, tall)}${path('flat', 160, 92, flat)}${dots}</div></div>`;
}

/** The year as one octagonal spiral from January (centre) to December: each day with commits is a station. */
function spiral(x: Ctx): string {
  const start = x.b.period.start; const total = Math.max(1, Math.round((Date.parse(x.b.period.end) - Date.parse(start)) / 86400000) + 1);
  const turns = 4; const corners: [number, number][] = [];
  for (let k = 0; k <= turns * 8; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 4; const r = 9 + (38 * k) / (turns * 8);
    corners.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]);
  }
  const acc = [0];
  for (let i = 1; i < corners.length; i++) acc.push(acc[i - 1]! + Math.hypot(corners[i]![0] - corners[i - 1]![0], corners[i]![1] - corners[i - 1]![1]));
  const all = acc.at(-1)!;
  const point = (f: number): { p: [number, number]; seg: number } => {
    const want = f * all; let i = 1; while (i < acc.length - 1 && acc[i]! < want) i++;
    const u = (want - acc[i - 1]!) / Math.max(0.001, acc[i]! - acc[i - 1]!);
    return { p: [corners[i - 1]![0] + u * (corners[i]![0] - corners[i - 1]![0]), corners[i - 1]![1] + u * (corners[i]![1] - corners[i - 1]![1])], seg: i };
  };
  const xy = (p: [number, number]) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
  const max = Math.max(1, ...Object.values(x.s['calendar.days']));
  let lines = ''; let stops = ''; let marks = '';
  periodMonths(x.b).forEach((ym, m) => {
    const from = Math.max(0, Math.round((Date.parse(`${ym}-01`) - Date.parse(start)) / 86400000));
    const [y, mo] = ym.split('-').map(Number) as [number, number];
    const to = Math.min(total, from + new Date(Date.UTC(y, mo, 0)).getUTCDate());
    const a = point(from / total); const b = point(to / total);
    let d = `M${xy(a.p)}`; for (let i = a.seg; i < b.seg; i++) d += `L${xy(corners[i]!)}`; d += `L${xy(b.p)}`;
    lines += `<path class="ln c${(m % 6) + 1} tr-fade" style="--i:${m}" d="${d}"/>`;
    marks += `<circle class="mk" cx="${a.p[0].toFixed(2)}" cy="${a.p[1].toFixed(2)}" r="1.5"/>`;
    for (let day = from; day < to; day++) {
      const key = addDays(start, day); const c = x.s['calendar.days'][key] ?? 0;
      if (c <= 0) continue;
      const p = point((day + 0.5) / total).p;
      stops += `<circle class="st" cx="${p[0].toFixed(2)}" cy="${p[1].toFixed(2)}" r="${(0.4 + 0.85 * Math.sqrt(c / max)).toFixed(2)}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"/>`;
    }
  });
  const first = point(0).p; const last = point(1).p; const months = periodMonths(x.b);
  const ends = `<circle class="term" cx="${first[0].toFixed(2)}" cy="${first[1].toFixed(2)}" r="2.6"/><circle class="term" cx="${last[0].toFixed(2)}" cy="${last[1].toFixed(2)}" r="2.6"/><text x="50" y="49">${esc(monthName(x.locale, months[0]!).toUpperCase())}</text><text x="50" y="55">${esc(monthName(x.locale, months.at(-1)!).toUpperCase())}</text><path class="to" d="M50 50.4v1.4"/>`;
  return fit(1, 'tr-spiral', `<svg viewBox="0 0 100 100" role="group" aria-label="${t(x, 's.print.alt')}">${lines}${marks}<g data-rove>${stops}</g>${ends}</svg>`);
}

/**
 * You in the middle of the fare zones, each person on a line of their own: the closer the collaboration, the shorter
 * the line and the fewer the stops, and the more trips the thicker.
 */
function netMap(x: Ctx): string {
  const people = collaborators(x).sort((a, b) => b.closeness - a.closeness);
  const max = Math.max(1, ...people.map((p) => p.count));
  // Diagonals for the nearest, the sides for the farthest: the short lines never meet the labels of the long ones.
  const slots = [-130, -40, 140, 40, 180, 0];
  let art = [46, 33, 20].map((r) => `<circle class="zone" cx="50" cy="50" r="${r}"/>`).join(''); let labels = '';
  people.forEach((p, i) => {
    const deg = slots[i]!; const a = (deg * Math.PI) / 180; const stops = i + 1;
    // The distance is the closeness itself: from inside the first zone for the closest to the edge of the last.
    const far = 17 + (1 - p.closeness) * 31;
    const ex = 50 + far * Math.cos(a); const ey = 50 + far * Math.sin(a);
    let ticks = '';
    for (let k = 1; k < stops; k++) {
      const f = 10 + ((far - 10) * k) / stops;
      ticks += `<circle class="mid" cx="${(50 + f * Math.cos(a)).toFixed(2)}" cy="${(50 + f * Math.sin(a)).toFixed(2)}" r="1.15"/>`;
    }
    const w = 1.2 + 3.4 * (p.count / max);
    art += `<g class="c${i + 1} tr-grow" style="--i:${i}"><path class="ln" style="stroke-width:${w.toFixed(2)}" d="M50 50L${ex.toFixed(2)} ${ey.toFixed(2)}"/>${ticks}<circle class="end" cx="${ex.toFixed(2)}" cy="${ey.toFixed(2)}" r="3"/></g>`;
    const left = Math.max(17, Math.min(83, ex)); const below = deg > 0 && deg < 180;
    const top = below ? ey + 4.5 : ey - 4.5;
    labels += `<div class="tr-at${below ? ' below' : ''}" style="left:${pct(left)};top:${pct(top)}"><button type="button" class="tr-person c${i + 1} tr-in" style="--i:${i}" data-d="person:${esc(p.login)}" aria-label="${esc(`${p.login} · ${pl(x, 'tr.net.stops', stops)} · ${x.t('u.interactions', { n: p.count })}`)}"><b title="${esc(p.login)}">${esc(p.login)}</b><span>${esc(pl(x, 'tr.net.stops', stops))}</span></button></div>`;
  });
  const me = `<circle class="hub" cx="50" cy="50" r="9"/><text x="50" y="50">${t(x, 's.net.me')}</text>`;
  return fit(1, 'tr-netmap', `<svg viewBox="0 0 100 100" role="img" aria-label="${t(x, 's.net.alt')}">${art}${me}</svg>${labels}`, ' data-rove');
}

/** A train of `n` cars heading right (or left), as long as its figure. */
const train = (n: number, cls: string): string => `<span class="tr-train ${cls}" aria-hidden="true">${'<i class="car"></i>'.repeat(n)}${n ? '<i class="loco"></i>' : ''}</span>`;

const screens: DesignModule['screens'] = {
  open: (x) => A(`${kick(x, 'tr.open.k')}<h4 class="tr-mega tr-in" style="--i:1">${t(x, 'tr.open.title')}</h4>`)
    + V(`<div class="tr-atlas">${coverMap()}<div class="tr-plate tr-pop" style="--i:3"><small>${esc(x.name)}</small><b>${esc(x.b.period.label)}</b><span aria-hidden="true"><i class="c2"></i><i class="c3"></i><i class="c4"></i><i class="c6"></i></span></div></div>`)
    + B(`<p class="tr-go tr-in" data-more style="--i:6"><span class="on-tap">${t(x, 'tr.open.foot', tapVars(x))}</span><span class="on-side">${t(x, 'tr.open.footSide')}</span></p>`),

  repos: (x) => A(`${kick(x, 'tr.repos.k')}${head(t(x, 'tr.repos.say'))}${note(esc(pl(x, 'tr.repos.count', x.s['volume.repos'])), 2, 'tr-sub')}`)
    + V(repoMap(x)),

  commits: (x) => {
    const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits])); const vals = months.map((m) => by.get(m) ?? 0); const max = Math.max(1, ...vals);
    // The line runs to and fro: three stations across on a phone, four on a wide stage.
    const net = (cls: string, cols: number, cell: number, high: number) => {
      const rows = Math.ceil(months.length / cols);
      const at = (i: number): [number, number] => { const row = Math.floor(i / cols); const col = i % cols; return [cell * ((row % 2 ? cols - 1 - col : col) + 0.5), high * row + 12]; };
      let d = `M${at(0)[0]} ${at(0)[1]}`;
      for (let i = 1; i < months.length; i++) {
        const [px, py] = at(i - 1); const [qx, qy] = at(i);
        if (py === qy) d += `H${qx}`;
        else { const out = px > (cols * cell) / 2 ? 1 : -1; d += `C${px + out * cell * 0.62} ${py} ${qx + out * cell * 0.62} ${qy} ${qx} ${qy}`; }
      }
      const w = cols * cell; const h = rows * high;
      return { at, w, h, svg: `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="ln c1 tr-fade" d="${d}"/></svg>` };
    };
    const tall = net('tall', 3, 33, 33); const flat = net('flat', 4, 36, 32);
    const stations = months.map((m, i) => {
      const v = vals[i]!; const [px, py] = tall.at(i); const [qx, qy] = flat.at(i);
      const style = `style="--i:${i};--x:${pct((px / tall.w) * 100)};--y:${pct((py / tall.h) * 100)};--xw:${pct((qx / flat.w) * 100)};--yw:${pct((qy / flat.h) * 100)};--d:${(v ? 0.34 + 0.66 * Math.sqrt(v / max) : 0.22).toFixed(2)}"`;
      const body = `<i class="disc" aria-hidden="true"></i><span><small>${esc(monthName(x.locale, m).replace('.', ''))}</small> <b>${x.n(v)}</b></span>`;
      return v > 0
        ? `<button type="button" class="tr-month tr-pop${v === max ? ' pk' : ''}" ${style} data-d="month:${m}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}">${body}</button>`
        : `<div class="tr-month tr-pop nil" ${style}>${body}</div>`;
    }).join('');
    const total = x.n(x.s['volume.commits']);
    return A(`${kick(x, 'tr.commits.k')}${head(t(x, 'tr.commits.say'))}<div class="tr-total ${len(total)}" data-replay>${flaps(total)}</div><p class="tr-unit tr-in" style="--i:3">${t(x, x.s['volume.commits'] === 1 ? 'tr.commits.unit1' : 'tr.commits.unit')}</p>`)
      + V(`<div class="tr-fit"><div class="tr-box tr-map tr-ring" style="--r:${(tall.w / tall.h).toFixed(4)};--rw:${(flat.w / flat.h).toFixed(4)}" data-rove>${tall.svg}${flat.svg}${stations}</div></div>`)
      + B(`<div class="tr-pills tr-in" style="--i:8">${x.s['volume.perDay'] > 0 ? `<span>${t(x, 's.commits.perDay', { v: x.d(x.s['volume.perDay']) })}</span>` : ''}${more(x, 'commits', 9, true)}</div>`);
  },

  languages: (x) => {
    const all = x.s['code.languages']; const top = all.slice(0, 5);
    const rest = Math.max(0, 100 - top.reduce((n, l) => n + l.pct, 0));
    const list = [...top.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(all.length > 5 && rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
    const sum = list.reduce((n, l) => n + l.pct, 0) || 1;
    const widths = list.map((l) => Math.max(1.3, Math.min(9, (l.pct / sum) * 24)));
    const H = list.length * 19 + 8; let right = 4 + widths.reduce((n, w) => n + w + 0.9, 0);
    let art = ''; let labels = '';
    list.forEach((l, i) => {
      const w = widths[i]!; const cx = right - w / 2; right -= w + 0.9; const y = 20 + i * 19; const turn = 10;
      art += `<g class="c${(i % 6) + 1}${l.key === 'langs:other' ? ' other' : ''} tr-fade" style="--i:${i}"><path class="ln" style="stroke-width:${w.toFixed(2)}" d="M${cx.toFixed(2)} 3V${y - turn}Q${cx.toFixed(2)} ${y} ${(cx + turn).toFixed(2)} ${y}H46"/><circle class="end" cx="46" cy="${y}" r="3.3"/></g>`;
      const inner = `<b title="${esc(l.name)}">${esc(l.name)}</b><em>${x.d(l.pct)}&#160;%</em>`;
      const style = `style="--i:${i}"`;
      labels += `<div class="tr-at-row" style="top:${pct((y / H) * 100)}">${viewFor(x, l.key) ? `<button type="button" class="tr-lang tr-in" ${style} data-d="${esc(l.key)}">${inner}</button>` : `<div class="tr-lang tr-in" ${style}>${inner}</div>`}</div>`;
    });
    return A(`${kick(x, 'tr.languages.k')}${head(`${t(x, 'tr.languages.say')} <span class="tr-hi">${esc(all[0]!.name)}</span>`)}`)
      + V(fit(100 / H, 'tr-branch', `<svg viewBox="0 0 100 ${H}" aria-hidden="true">${art}</svg>${labels}`, ' data-rove'))
      + B(note(t(x, x.s['code.languagesEstimated'] ? 's.languages.estimated' : 'tr.languages.foot'), 7));
  },

  calendar: (x) => {
    const days = x.s['calendar.days']; const bz = x.s['calendar.busiest']; const max = Math.max(1, ...Object.values(days));
    // One line for each month, with a stop for each day that had commits: the busier the month, the longer its line.
    const months = periodMonths(x.b).map((ym, i) => {
      const run = Object.entries(days).filter(([k, c]) => k.startsWith(ym) && c > 0).sort(([a], [b]) => a.localeCompare(b));
      const name = monthName(x.locale, ym).replace('.', '');
      const stops = run.map(([key, c]) => `<button type="button" class="h l${Math.min(4, Math.ceil((c / max) * 4))}${bz?.date === key ? ' best' : ''}" data-d="day:${key}" aria-label="${esc(`${dayLabel(x.locale, key)} · ${x.t('u.commits', { n: c })}`)}"></button>`).join('');
      const tag = viewFor(x, `month:${ym}`) ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(monthName(x.locale, ym))}">${esc(name)}</button>` : `<span class="mn">${esc(name)}</span>`;
      return `<div class="m c${(i % 6) + 1}">${tag}<span class="way"><span class="run tr-wipe" style="--i:${i};width:${pct((run.length / 31) * 100)}">${stops}</span></span><em>${x.n(run.length)}</em></div>`;
    }).join('');
    return A(`${kick(x, 'tr.calendar.k')}${head(t(x, 'tr.calendar.say'))}`)
      + V(`<div class="tr-months" data-rove>${months}</div>`)
      + B(note(`${t(x, 's.calendar.days', { n: x.s['volume.activeDays'] })}${bz ? `<br>${t(x, 's.calendar.busiest')} <span class="tr-hi">${esc(`${dayLabel(x.locale, bz.date)} · ${x.t('u.commits', { n: bz.commits })}`)}</span>` : ''}`, 9));
  },

  clock: (x) => {
    const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
    const row = (i: number) => {
      const v = h[i] ?? 0; const marks = v ? Math.max(1, Math.round((v / max) * 10)) : 0;
      const hh = String(i).padStart(2, '0');
      const body = `<span class="hr">${hh}</span><span class="tm" aria-hidden="true">${'<i></i>'.repeat(marks)}</span>`;
      return v > 0
        ? `<button type="button" class="tr-slot tr-in${i === peak ? ' pk' : ''}" style="--i:${i % 12}" data-d="hour:${i}" aria-label="${esc(`${hh}:00 · ${x.t('u.commits', { n: v })}`)}">${body}</button>`
        : `<div class="tr-slot tr-in" style="--i:${i % 12}">${body}</div>`;
    };
    return A(`${kick(x, 'tr.clock.k')}${head(t(x, 'tr.clock.say'))}<p class="tr-time tr-pop" style="--i:2">${String(peak).padStart(2, '0')}:00</p>`)
      + V(`<div class="tr-fit"><div class="tr-times" data-rove><div>${Array.from({ length: 12 }, (_, i) => row(i)).join('')}</div><div>${Array.from({ length: 12 }, (_, i) => row(i + 12)).join('')}</div></div></div>`)
      + B(note(t(x, 's.clock.night', { v: x.d(x.s['rhythm.nightPct']) }), 8));
  },

  chrono: (x) => {
    const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const p = Math.round(((angle + 90) / 180) * 100);
    const stops = Array.from({ length: 9 }, (_, i) => `<i class="st" style="top:${pct((i + 1) * 10)}"></i>`).join('');
    const end = (cls: string, name: string, key: string, time: string | null, i: number) => {
      const open = time ? dd(x, `hour:${Number(time.slice(0, 2))}`) : '';
      const tag = open ? 'button' : 'div';
      return `<${tag}${open ? ` type="button" aria-label="${esc(`${x.t(name)} · ${x.t(key)}: ${time}`)}"` : ''}${open} class="tr-end ${cls} tr-in" style="--i:${i}"><strong>${t(x, name)}</strong><b>${esc(time ?? '–')}</b><span>${t(x, key)}</span></${tag}>`;
    };
    const read = p >= 50 ? x.t('s.chrono.owlPct', { v: p }) : x.t('s.chrono.larkPct', { v: 100 - p });
    return A(`${kick(x, 'tr.chrono.k')}${head(`${t(x, 'tr.chrono.say')} <span class="tr-hi">${t(x, `tr.chrono.${kind}`)}</span>`)}`)
      + V(`<div class="tr-termini"><div class="tr-run" aria-hidden="true"><i class="tr-steel"></i>${stops}<span class="mover" style="--p:${p}"><span class="car"><i></i><i></i></span></span></div>${end('dawn', 's.chrono.endLark', 'tr.chrono.first', x.s['rhythm.earliest'], 4)}<p class="tr-here tr-pop" style="--i:6">${esc(read)}</p>${end('night', 's.chrono.endOwl', 'tr.chrono.last', x.s['rhythm.latest'], 5)}</div>`);
  },

  streak: (x) => {
    const n = x.s['streak.longest']; const { before } = streakDots(n);
    const s = x.s['streak.start']; const e = x.s['streak.end'];
    return A(`${kick(x, 'tr.streak.k')}<p class="tr-count tr-pop" style="--i:1">${x.n(n)}</p>${head(t(x, n === 1 ? 'tr.streak.say1' : 'tr.streak.say'), 2)}`)
      + V(`${before ? note(esc(pl(x, 'tr.streak.before', before)), 3) : ''}${crossing(x)}`)
      + B(`${s && e ? `<div class="tr-route tr-in" style="--i:7"><span><small>${t(x, 'tr.from')}</small><b>${esc(dayLabel(x.locale, s))}</b></span><i aria-hidden="true"></i><span><small>${t(x, 'tr.to')}</small><b>${esc(dayLabel(x.locale, e))}</b></span></div>` : ''}${more(x, 'streak', 8)}`);
  },

  lines: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const net = x.s['volume.net'];
    const top = Math.max(1, a, d);
    const track = (key: string, sign: string, v: number, cls: string, i: number) => {
      const txt = `${sign}${x.n(v)}`;
      return `<div class="tr-work ${cls} tr-in" style="--i:${i}"><p><small>${t(x, key)}</small><b class="${len(txt)}" data-count="${v}" data-pre="${sign}">${txt}</b></p><div class="bed" aria-hidden="true"><i class="tr-wipe" style="--i:${i};width:${pct(v ? Math.max(3, (v / top) * 100) : 0)}"></i></div></div>`;
    };
    return A(`${kick(x, 'tr.lines.k')}${head(t(x, 'tr.lines.say'))}`)
      + V(`<div class="tr-fit"><div class="tr-works"><span class="hazard" aria-hidden="true"></span>${track('tr.lines.laid', '+', a, 'laid', 2)}${track('tr.lines.lifted', '−', d, 'lifted', 3)}<p class="tr-balance tr-in" style="--i:5"><span>${t(x, 'tr.lines.net')}</span><b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p><span class="hazard" aria-hidden="true"></span></div></div>`)
      + B(more(x, 'lines', 8));
  },

  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const cars = Math.max(1, Math.min(48, g.files)); const size = Math.max(1, g.additions + g.deletions);
    const added = Math.round((g.additions / size) * cars);
    const wagons = Array.from({ length: cars }, (_, i) => `<i class="${i < added ? 'add' : 'del'} tr-in" style="--i:${i % 16}"></i>`).join('');
    const stat = (key: string, value: string, cls = '') => `<div class="${cls}"><small>${t(x, key)}</small><b class="${len(value)}">${value}</b></div>`;
    return A(`${kick(x, 'tr.biggest.k')}${head(t(x, 'tr.biggest.say'))}`)
      + V(`<div class="tr-fit"><div class="tr-freight"><div class="tr-ticket tr-pop" style="--i:2"${dd(x, 'commit:biggest')}><p class="t1"><span>${t(x, 'tr.biggest.ticket')}</span><span>${esc(dayLabel(x.locale, g.date))}</span></p><p class="msg" title="${esc(g.message)}">${esc(g.message)}</p><p class="repo" title="${esc(g.repo)}">${esc(g.repo)} · ${esc(g.sha.slice(0, 7))}</p><div class="stats">${stat('s.lines.added', `+${x.n(g.additions)}`, 'add')}${stat('s.lines.deleted', `−${x.n(g.deletions)}`, 'del')}${stat('tr.biggest.files', x.n(g.files))}</div></div><div class="tr-wagons" aria-hidden="true" style="--cols:${cars <= 8 ? cars : cars <= 24 ? 8 : 12}">${wagons}</div></div></div>`)
      + B(note(esc(g.files <= cars ? pl(x, 'tr.biggest.cars', g.files) : x.t('tr.biggest.more', { n: x.n(cars) })), 8));
  },

  pipes: (x) => {
    const ok = x.s['delivery.successPct'] as number; const runs = x.s['delivery.pipelines'] as number;
    const monthly = x.s['delivery.monthly'] ?? [];
    const rows = periodMonths(x.b).map((ym) => monthly.find((m) => m.month === ym)).filter((m): m is NonNullable<typeof m> => !!m && m.ok + m.failed > 0);
    const busiest = Math.max(1, ...rows.map((m) => m.ok + m.failed));
    const log = rows.length
      ? rows.map((m, i) => `<div class="tr-sec tr-in" style="--i:${i}"><span class="mth">${esc(monthName(x.locale, m.month).replace('.', ''))}</span><span class="trk" aria-hidden="true"><i class="g" style="width:${pct((m.ok / busiest) * 100)}"></i>${m.failed ? `<i class="r" style="width:${pct(Math.max(3, (m.failed / busiest) * 100))}"></i>` : ''}</span><span class="f">${m.failed ? x.n(m.failed) : ''}</span></div>`).join('')
      : `<div class="tr-lamps" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => `<i class="${i < Math.round((ok / 100) * 30) ? 'g' : 'r'} tr-pop" style="--i:${i}"></i>`).join('')}</div>`;
    return A(`${kick(x, 'tr.pipes.k')}<div class="tr-signal tr-in" style="--i:1"><span class="head" aria-hidden="true"><i></i><i></i><i class="lit"></i></span><p class="tr-pct" data-count="${Math.round(ok)}" data-suf=" %">${Math.round(ok)} %</p></div>${head(t(x, 'tr.pipes.say'), 2)}`)
      + V(`<div class="tr-fit"><div class="tr-panel">${rows.length ? `<p class="key" aria-hidden="true"><span class="g">${t(x, 'tr.pipes.ontime')}</span><span class="r">${t(x, 'tr.pipes.cut')}</span></p>` : ''}${log}</div></div>`)
      + B(`<div class="tr-pills tr-in" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes"><span>${t(x, 's.pipes.total', { n: runs })}</span></button>` : `<span>${t(x, 's.pipes.total', { n: runs })}</span>`}${x.s['delivery.fixed'] ? `<span>${t(x, 's.pipes.fixed', { n: x.s['delivery.fixed'] })}</span>` : ''}</div>`);
  },

  words: (x) => {
    const w = x.s['text.words'].slice(0, 12); const top = w[0]!; const max = Math.max(1, top.count);
    const plate = (v: { word: string; count: number }, i: number) => {
      const size = i === 0 ? '' : ` style="--i:${i};--s:${(0.55 + 0.45 * (v.count / max)).toFixed(2)}"`;
      return `<button type="button" class="tr-enamel c${(i % 5) + 1}${i === 0 ? ' top' : ''}${v.word.length > 14 ? ' long huge-word' : v.word.length > 9 ? ' long' : ''} tr-pop"${i === 0 ? ' style="--i:0"' : size} data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">${i === 0 ? `<small>${t(x, 'tr.words.next')}</small>` : ''}<b>${esc(v.word)}</b><em>${x.n(v.count)}</em></button>`;
    };
    return A(`${kick(x, 'tr.words.k')}${head(t(x, 'tr.words.say'))}`)
      + V(`<div class="tr-fit"><div class="tr-wall" data-rove>${w.map(plate).join('')}</div></div>`)
      + B(note(t(x, 'tr.words.foot'), 8));
  },

  reviews: (x) => {
    const given = x.s['collab.reviewsGiven'] ?? 0; const got = x.s['collab.reviewsReceived'] ?? 0; const max = Math.max(1, given, got);
    const cars = (v: number) => (v ? Math.max(1, Math.round((v / max) * 6)) : 0);
    const side = (key: string, v: number, cls: string, i: number) => `<div class="tr-dir ${cls} tr-in" style="--i:${i}"${dd(x, 'reviews')}><b data-count="${v}">${x.n(v)}</b><span>${t(x, key)}</span></div>`;
    const hours = x.s['collab.avgFirstReviewHours'];
    return A(`${kick(x, 'tr.reviews.k')}${head(t(x, given === got ? 'tr.reviews.even' : given > got ? 'tr.reviews.more' : 'tr.reviews.less'))}`)
      + V(`<div class="tr-fit"><div class="tr-platform" data-rove><div class="way out">${train(cars(given), 'go')}</div>${side('tr.reviews.given', given, 'out', 2)}<div class="island" aria-hidden="true"></div>${side('tr.reviews.received', got, 'in', 3)}<div class="way in">${train(cars(got), 'back')}</div></div></div>`)
      + B(hours !== null ? `<div class="tr-next tr-in" style="--i:7"><span>${t(x, 'tr.reviews.wait')}</span><b>${esc(x.t('u.hours', { v: x.d(hours) }))}</b></div>` : '');
  },

  net: (x) => {
    const n = collaborators(x).sort((a, b) => b.closeness - a.closeness);
    return A(`${kick(x, 'tr.net.k')}${head(t(x, 's.net.say'))}`) + V(netMap(x))
      + B(note(`${t(x, 'tr.net.foot')}${n[0] ? ` <span class="tr-hi">${esc(n[0].login)}</span>` : ''}`, 8));
  },

  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const k1 = g.until ? 's.growth.p1' : 's.growth.h1'; const k2 = g.until ? 's.growth.p2' : 's.growth.h2';
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, lower: boolean, i: number) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1); const delta = a ? Math.round(((b - a) / a) * 100) : 0; const good = lower ? b <= a : b >= a;
      const same = a === b || (!!a && !delta);
      const change = same ? x.t('jx.same') : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      const half = (key: string, v: number, cls: string) => `<span class="half ${cls}"><small>${t(x, key)}</small><b>${x.n(v)}${esc(unit)}</b><i style="width:${pct(Math.max(4, (v / max) * 100))}"></i></span>`;
      return `<button type="button" class="tr-return tr-in" style="--i:${i}" data-d="growth:${id}" aria-label="${esc(name)}"><span class="hd"><span>${esc(name)}</span><b class="${good ? 'up' : 'down'}">${esc(change)}</b></span><span class="halves">${half(k1, a, 'one')}${half(k2, b, 'two')}</span></button>`;
    };
    return A(`${kick(x, 'tr.growth.k')}${head(t(x, 'tr.growth.say'))}`)
      + V(`<div class="tr-fit"><div class="tr-returns" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', false, 2)}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', true, 3)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', false, 4)}</div></div>`)
      + B(g.until ? note(t(x, 's.growth.running', { date: dayLabel(x.locale, g.until) }), 8, 'tr-small') : '');
  },

  print: (x) => A(`${kick(x, 'tr.print.k')}${head(t(x, 'tr.print.say'))}`)
    + V(spiral(x))
    + B(note(t(x, 'tr.print.foot'), 7)),

  badges: (x) => {
    const earned = x.b.profile.badges; const locked = lockedBadges(x); const n = earned.length + locked.length;
    const mark = (e: EarnedBadge | LockedBadge, name: string, lock: boolean) => { const m = badgeArt(x, e, name, lock); return `<span class="o${m.cls}"${m.attr}>${m.inner}</span>`; };
    const cells = [
      ...earned.map((e, i) => `<button type="button" class="tr-bg c${(i % 5) + 1} tr-pop" style="--i:${i}" data-d="badge:${esc(e.id)}">${mark(e, label(x, 'badge.' + e.id, e.id), false)}<span class="nm">${esc(label(x, 'badge.' + e.id, e.id))}</span></button>`),
      ...locked.map((e, i) => `<button type="button" class="tr-bg lock tr-pop" style="--i:${earned.length + i}" data-d="badge:${esc(e.id)}">${mark(e, badgeName(x, e), true)}<span class="nm">${esc(badgeName(x, e))}</span></button>`),
    ];
    return A(`${kick(x, 'tr.badges.k')}${head(esc(pl(x, 'tr.badges.say', earned.length)))}`)
      + V(`<div class="tr-fit"><div class="tr-stations" data-size="${badgeSize(n)}"${n < 3 ? ` style="--cols:${n}"` : ''} data-rove>${cells.join('')}</div></div>`)
      + B(note(t(x, locked.length ? 'tr.badges.grey' : 's.badges.all'), 8, 'tr-small'));
  },

  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id);
    const mod = x.b.profile.modifier ? label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '';
    const lines = traits(x.s).map(([id, v], i) => `<button type="button" class="tr-trait c${i + 1} tr-in" style="--i:${i + 3}" data-d="trait:${esc(id)}"><span>${t(x, 'trait.' + id)}</span><b>${v}</b><span class="rl" aria-hidden="true"><i class="tr-wipe" style="--i:${i};width:${pct(v)}"></i>${Array.from({ length: 11 }, (_, k) => `<s${k * 10 <= v ? ' class="f"' : ''}></s>`).join('')}</span></button>`).join('');
    const longest = Math.max(...name.split(' ').map((w) => w.length));
    return A(`${kick(x, 'tr.archetype.k')}<p class="tr-you tr-in" style="--i:1">${t(x, 'tr.archetype.you')}</p><p class="tr-arch ${longest > 13 ? 'xl' : longest > 9 ? 'l' : ''} tr-in" style="--i:2">${esc(name)}</p>${mod ? `<p class="tr-via tr-in" style="--i:3">${esc(mod)}</p>` : ''}`)
      + V(`<div class="tr-fit"><div class="tr-wayfind"><button type="button" class="fig tr-picto" aria-label="${esc(name)}">${archetypeArt(x, name)}</button><div class="tr-traits" data-rove>${lines}</div></div></div>`);
  },

  share: (x) => {
    const a = x.b.profile.archetype;
    const name = a ? label(x, 'archetype.' + a.id, a.id) + (x.b.profile.modifier ? ' ' + label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier) : '') : '';
    // The bars of the ticket are the months of the year: as wide as each was busy.
    const vals = x.s['volume.monthly'].map((m) => m.commits); const max = Math.max(1, ...vals); const r = rng(hashStr(x.b.person.id));
    const code = vals.map((v) => `<i style="flex-grow:${(1 + (v / max) * 4).toFixed(2)}"></i><s style="flex-grow:${(0.6 + r() * 0.8).toFixed(2)}"></s>`).join('');
    const commits = x.n(x.s['volume.commits']); const days = x.n(x.s['volume.activeDays']);
    return A(`${kick(x, 'tr.share.k')}${head(t(x, 'tr.share.say'))}`)
      + V(`<div class="tr-fit"><div class="tr-travel tr-pop" style="--i:2"><p class="t1"><b>${t(x, 'tr.share.card')}</b><span>${esc(x.b.period.label)}</span></p><p class="holder" title="${esc(x.name)}">${esc(x.name)}</p><div class="nums"><div><b class="${len(commits)}">${commits}</b><span>${t(x, 's.share.commits')}</span></div><div><b class="${len(days)}">${days}</b><span>${t(x, 's.share.days')}</span></div></div>${name ? `<p class="kind"><small>${t(x, 's.share.arch')}</small><b>${esc(name)}</b></p>` : ''}<div class="bars" aria-hidden="true">${code}</div></div></div>`);
  },
};
export default screens;
