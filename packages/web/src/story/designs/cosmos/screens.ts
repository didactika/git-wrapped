/**
 * An engraved atlas of the sky: every screen is a numbered plate with its own instrument (an almanac wheel, an orbit, a
 * constellation, a balance, a catalogue, an all-sky chart…), drawn with fine lines and read through numbered legends.
 */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import { figureName } from '../../figures';
import { esc, hashStr, icon, rng } from '../../util';
import { A, V, B, addDays, badgeName, badgeSize, chronoKind, collaborators, dayLabel, dd, label, lockedBadges, monthName, more, periodMonths, streakDots, traits, viewFor, archetypeArt, badgeArt } from '../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { tapVars } from '../../screens';
import type { Ctx } from '../../ctx';
import { CONSTELLATIONS } from './constellations';
import { GREEK, circle, f, fig, head, legend, line, note, polar, roman, star, svg, text, ticks } from './kit';

const num = (x: Ctx, v: number, cls = '', pre = ''): string => `<span class="${cls}" data-count="${v}" data-pre="${pre}">${pre}${x.n(v)}</span>`;
const total = (list: number[]): number => list.reduce((t, v) => t + v, 0);
/** A pressable group of a chart: its own hit area, a name for those who do not see it. */
const spot = (x: Ctx, key: string, name: string, content: string): string => {
  const at = dd(x, key);
  return at ? `<g class="cos-spot"${at} aria-label="${esc(name)}">${content}</g>` : `<g>${content}</g>`;
};

/** An armillary sphere: graduated rim, meridians and the band of the ecliptic. */
function armillary(x: Ctx): string {
  const c = 100;
  let inner = '';
  for (const rx of [18, 40, 60]) inner += `<ellipse class="cos-ln" cx="${c}" cy="${c}" rx="${rx}" ry="72"/>`;
  for (const ry of [16, 40, 62]) inner += `<ellipse class="cos-ln faint" cx="${c}" cy="${c}" rx="72" ry="${ry}"/>`;
  const r = rng(hashStr(x.b.person.id));
  let stars = '';
  for (let i = 0; i < 46; i++) {
    const [px, py] = polar(c, c, 6 + Math.sqrt(r()) * 63, r() * 360); const size = r();
    stars += size > 0.86 ? star(px, py, 3.6, 'cos-dot cos-tw', 4, 0.26, ` style="--i:${i % 9}"`) : circle(px, py, 0.45 + size * 0.7, 'cos-dot');
  }
  return svg('0 0 200 200',
    `<g class="cos-turn" style="--d:80s">${circle(c, c, 96, 'cos-ln')}${circle(c, c, 88, 'cos-ln')}${ticks(c, c, 88, 360 / 3, 2.4, 10)}</g>`
    + circle(c, c, 72, 'cos-ln bold') + inner
    + `<g transform="rotate(-23.4 100 100)"><ellipse class="cos-ln hi" cx="${c}" cy="${c}" rx="84" ry="22"/><ellipse class="cos-ln hi" cx="${c}" cy="${c}" rx="84" ry="27"/><path class="cos-tick hi" d="${Array.from({ length: 36 }, (_, i) => { const a = (i * Math.PI) / 18; return `M${f(c + 84 * Math.cos(a))} ${f(c + 22 * Math.sin(a))}L${f(c + 84 * Math.cos(a))} ${f(c + 27 * Math.sin(a))}`; }).join('')}"/></g>`
    + stars
    + line(c, 1, c, 28, 'cos-ln bold') + line(c, 172, c, 199, 'cos-ln bold') + circle(c, 24, 2.4, 'cos-knock') + circle(c, 176, 2.4, 'cos-knock'), 'cos-armil');
}

/** The year as a wheel: one orbit a weekday, one step of angle a week, every day a star of the size of its commits. */
function wheel(x: Ctx): string {
  const { s, locale } = x; const days = s['calendar.days']; const bz = s['calendar.busiest'];
  const months = periodMonths(x.b); const first = `${months[0]}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const max = Math.max(1, ...Object.values(days));
  const length = months.reduce((t, m) => { const [y, mm] = m.split('-').map(Number) as [number, number]; return t + new Date(Date.UTC(y, mm, 0)).getUTCDate(); }, 0);
  const weeks = Math.ceil((length + lead) / 7);
  const GAP = 18; const step = (360 - GAP) / weeks;
  const angle = (i: number) => GAP / 2 + (Math.floor((i + lead) / 7) + 0.5) * step;
  const c = 100; const ring = (wd: number) => 39 + wd * 6.5;
  let orbits = ''; for (let w = 0; w < 7; w++) orbits += circle(c, c, ring(w), 'cos-ln faint');
  let marks = ''; let labels = ''; let dots = ''; let i = 0;
  const initials = Array.from({ length: 7 }, (_, w) => new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + w))));
  initials.forEach((l, w) => { marks += text(c, c - ring(w) + 1.7, l, 'cos-wd'); });
  for (const ym of months) {
    const [y, m] = ym.split('-').map(Number) as [number, number]; const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const from = angle(i) - step / 2; const to = angle(i + n - 1) + step / 2;
    const [ax, ay] = polar(c, c, 82, from); const [bx, by] = polar(c, c, 97, from);
    marks += line(ax, ay, bx, by, 'cos-ln');
    const inMonth = total(Object.entries(days).filter(([k]) => k.startsWith(ym)).map(([, v]) => v));
    const [lx, ly] = polar(c, c, 89.6, (from + to) / 2);
    const body = text(lx, ly + 2, monthName(locale, ym).replace('.', ''), inMonth > 0 ? 'cos-mo' : 'cos-mo off');
    labels += inMonth > 0 ? spot(x, `month:${ym}`, `${monthName(locale, ym)} · ${x.t('u.commits', { n: inMonth })}`, circle(lx, ly, 6.5, 'cos-hit') + body) : body;
    for (let k = 1; k <= n; k++, i++) {
      const key = `${ym}-${String(k).padStart(2, '0')}`; const v = days[key] ?? 0; const wd = (i + lead) % 7;
      const [px, py] = polar(c, c, ring(wd), angle(i));
      if (v <= 0) { dots += circle(px, py, 0.34, 'cos-none'); continue; }
      const size = Math.sqrt(v / max); const r = 1 + size * 2;
      const mark = size > 0.75 ? star(px, py, r * 1.55, 'cos-dot', 4, 0.36) : circle(px, py, r, 'cos-dot');
      dots += spot(x, `day:${key}`, `${dayLabel(locale, key)} · ${x.t('u.commits', { n: v })}`, circle(px, py, 3.2, 'cos-hit') + mark + (bz?.date === key ? circle(px, py, r + 2.4, 'cos-ln hi bold cos-ping') : ''));
    }
  }
  let rim = circle(c, c, 82, 'cos-ln') + circle(c, c, 97, 'cos-ln') + circle(c, c, 99, 'cos-ln bold') + circle(c, c, 33, 'cos-ln') + circle(c, c, 31, 'cos-ln faint');
  for (let w = 0; w < weeks; w++) { const [ax, ay] = polar(c, c, 80, GAP / 2 + (w + 0.5) * step); const [bx, by] = polar(c, c, 82, GAP / 2 + (w + 0.5) * step); rim += line(ax, ay, bx, by, 'cos-tick'); }
  const active = s['volume.activeDays'];
  const mid = `<text class="cos-mid" x="100" y="104">${x.n(active)}</text><text class="cos-midl" x="100" y="115">${esc(x.t(active === 1 ? 'cos.calendar.light1' : 'cos.calendar.light'))}</text>`;
  return svg('0 0 200 200', `<g class="cos-rim">${rim}</g>${orbits}${marks}${mid}<g class="cos-rise">${labels}</g><g class="cos-rise" data-rove style="--i:3">${dots}</g>`, 'cos-wheel', ` role="group" aria-label="${esc(x.t('slide.calendar'))}"`);
}

/** The months as places of the Earth on its way round: the bigger the planet, the more commits. */
function orbit(x: Ctx): { html: string; best: string } {
  const months = periodMonths(x.b); const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = months.map((m) => by.get(m) ?? 0); const max = Math.max(1, ...vals);
  const cx = 60; const cy = 54; const rx = 42; const ry = 36;
  let planets = ''; let labels = ''; let best = '';
  months.forEach((m, i) => {
    const deg = (i * 360) / months.length; const a = ((deg - 90) * Math.PI) / 180;
    const px = cx + rx * Math.cos(a); const py = cy + ry * Math.sin(a); const v = vals[i]!;
    const r = v > 0 ? 1.4 + Math.sqrt(v / max) * 4.6 : 0.9;
    if (v === max && v > 0 && !best) best = monthName(x.locale, m);
    labels += text(cx + (rx + 12.5) * Math.cos(a), cy + (ry + 11) * Math.sin(a) + 1.6, monthName(x.locale, m).replace('.', ''), v > 0 ? 'cos-mo' : 'cos-mo off');
    const body = v > 0
      ? circle(px, py, Math.max(r, 5), 'cos-hit') + circle(px, py, r, v === max ? 'cos-planet top' : 'cos-planet') + `<path class="cos-shade" d="M${f(px)} ${f(py - r)}A${f(r)} ${f(r)} 0 0 1 ${f(px)} ${f(py + r)}A${f(r * 0.45)} ${f(r)} 0 0 0 ${f(px)} ${f(py - r)}Z"/>` + (v === max ? `<ellipse class="cos-ln hi bold" cx="${f(px)}" cy="${f(py)}" rx="${f(r * 1.6)}" ry="${f(r * 0.5)}" transform="rotate(-18 ${f(px)} ${f(py)})"/>` : '')
      : circle(px, py, r, 'cos-none');
    planets += `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${v > 0 ? spot(x, `month:${m}`, `${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`, body) : body}</g>`;
  });
  let sun = circle(cx, cy, 9, 'cos-sun') + circle(cx, cy, 11, 'cos-ln hi');
  for (let i = 0; i < 40; i++) { const [ax, ay] = polar(cx, cy, 12.4, i * 9); const [bx, by] = polar(cx, cy, i % 2 ? 17 : 21, i * 9); sun += line(ax, ay, bx, by, 'cos-ln hi'); }
  const track = `<ellipse class="cos-ln" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/><ellipse class="cos-ln faint" cx="${cx}" cy="${cy}" rx="${rx + 2.5}" ry="${ry + 2.5}"/><ellipse class="cos-ln faint dash" cx="${cx}" cy="${cy}" rx="${rx * 0.66}" ry="${ry * 0.66}"/>`;
  return { best, html: svg('0 0 120 108', `${track}<g class="cos-turn" style="--d:60s;transform-origin:${cx}px ${cy}px">${sun}</g>${labels}<g data-rove>${planets}</g>`, '', ` role="group" aria-label="${esc(x.t('slide.commits'))}"`) };
}

/** The days of the longest streak joined as a constellation that winds outwards; the last one is the brightest. */
function constellation(x: Ctx): { html: string; before: number } {
  const n = x.s['streak.longest']; const { first, before } = streakDots(n); const start = x.s['streak.start'];
  const count = Math.max(1, n - first + 1); const r = rng(hashStr(x.b.person.id) + 7);
  let turn = -Math.PI / 2; let radius = count > 3 ? 11 : 9;
  const pts = Array.from({ length: count }, (_, i) => {
    if (i) { const step = 13.4 / radius; turn += step; radius += (step * 16) / (2 * Math.PI); }
    const wobble = (r() - 0.5) * 4.5 + (i && i === count - 1 ? 3 : 0);
    return [(radius + wobble) * Math.cos(turn), (radius + wobble) * Math.sin(turn), turn] as const;
  });
  let lines = ''; let stars = '';
  pts.forEach(([px, py, out], i) => {
    const next = pts[i + 1];
    if (next) {
      const dx = next[0] - px; const dy = next[1] - py; const len = Math.hypot(dx, dy) || 1; const gap = 3.4 / len;
      lines += line(px + dx * gap, py + dy * gap, next[0] - dx * gap, next[1] - dy * gap, 'cos-ln bold cos-draw', ` style="--i:${i};transform-origin:${f(px)}px ${f(py)}px"`);
    }
    const day = first + i; const iso = start ? addDays(start, day - 1) : ''; const commits = iso ? (x.s['calendar.days'][iso] ?? 0) : 0;
    const last = i === count - 1; const big = last ? 5.8 : 2.8 + (commits > 0 ? Math.min(1.8, Math.log2(commits + 1) * 0.4) : 0);
    const off = last ? 11 : 6.6;
    const body = circle(px, py, 6, 'cos-hit') + (last ? circle(px, py, 7, 'cos-ln hi') : '') + star(px, py, big, last ? 'cos-dot hi' : 'cos-dot', last ? 8 : 4, last ? 0.42 : 0.34) + text(px + off * Math.cos(out), py + off * Math.sin(out) + 1.5, String(day), 'cos-num');
    stars += `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${commits > 0 ? spot(x, `day:${iso}`, `${dayLabel(x.locale, iso)} · ${x.t('u.commits', { n: commits })}`, body) : body}</g>`;
  });
  // The plate is cut around the figure, never so tight that a lone star fills it.
  const half = Math.max(30, ...pts.map(([px]) => Math.abs(px) + 14)); const high = Math.max(30, ...pts.map(([, py]) => Math.abs(py) + 14));
  let field = ''; for (let i = 0; i < 40; i++) field += circle((r() - 0.5) * half * 2, (r() - 0.5) * high * 2, 0.28 + r() * 0.3, 'cos-none');
  return { before, html: svg(`${f(-half)} ${f(-high)} ${f(half * 2)} ${f(high * 2)}`, `${field}${lines}<g data-rove>${stars}</g>`, '', ` role="group" aria-label="${esc(x.t('slide.streak'))}"`) };
}

/** The diurnal arc: hours on the path of a sun that rises at six and sets at eighteen; below the horizon, the night. */
function sunPath(x: Ctx): string {
  const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
  const W = 120; const Y = 56; const X = (hour: number) => 6 + (hour * 108) / 24; const path = (hour: number) => Y - 42 * Math.sin(((hour - 6) * Math.PI) / 12);
  let night = '';
  for (let k = -46; k < W; k += 3.2) {
    const a = Math.max(0, 6 - k); const b = Math.min(46, 114 - k);
    if (b > a) night += `M${f(k + a)} ${f(Y + a)}L${f(k + b)} ${f(Y + b)}`;
  }
  let arc = ''; for (let k = 0; k <= 96; k++) arc += `${k ? 'L' : 'M'}${f(X(k / 4))} ${f(path(k / 4))}`;
  let stars = ''; let marks = '';
  h.forEach((v, i) => {
    const px = X(i + 0.5); const py = path(i + 0.5);
    if (v <= 0) { stars += circle(px, py, 0.7, 'cos-knock'); return; }
    const r = 1 + Math.sqrt(v / max) * 2.2;
    const body = circle(px, py, 3.4, 'cos-hit') + (i === peak ? circle(px, py, 4.8, 'cos-ln hi') + star(px, py, 4.4, 'cos-dot hi', 8, 0.45) : circle(px, py, r, 'cos-dot knocked'));
    stars += `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${spot(x, `hour:${i}`, `${String(i).padStart(2, '0')}:00 · ${x.t('u.commits', { n: v })}`, body)}</g>`;
  });
  [0, 6, 12, 18, 24].forEach((t) => { marks += line(X(t), Y - 2, X(t), Y + 2, 'cos-ln bold') + text(X(t) + (t === 6 ? 5 : t === 18 ? -5 : 0), t === 12 || t === 0 || t === 24 ? Y - 4 : Y + 7, `${String(t).padStart(2, '0')}`, 'cos-num'); });
  for (let t = 0; t <= 24; t++) marks += line(X(t), Y - 0.9, X(t), Y + 0.9, 'cos-tick');
  const peakY = path(peak + 0.5); const above = peakY < Y;
  const tag = (h[peak] ?? 0) > 0 ? text(Math.max(14, Math.min(106, X(peak + 0.5))), above ? peakY - 10 : peakY + 13, `${peak}:00`, 'cos-peak') : '';
  return svg('0 0 120 112', `<path class="cos-tick night" d="${night}"/>${line(3, Y, 117, Y, 'cos-ln bold')}${marks}<path class="cos-ln dash" d="${arc}"/><g data-rove>${stars}</g>${tag}`, '', ` role="group" aria-label="${esc(x.t('slide.clock'))}"`);
}

/** A moon waxing with the night owl: its lit part is that share, and the sun behind it shows the rest. */
function phase(pct: number): string {
  const c = 60; const r = 33; const p = Math.max(0.03, Math.min(1, pct / 100));
  // The terminator: an ellipse whose half width goes from +r (new) to -r (full).
  const w = r * (1 - 2 * p);
  const lit = `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${f(Math.abs(w))} ${r} 0 0 ${w > 0 ? 0 : 1} ${c} ${c - r}Z`;
  const suns = Math.max(8, Math.round((1 - p) * 40));
  let rays = '';
  for (let i = 0; i < 72; i++) {
    const long = Math.floor(((i + 1) * suns) / 72) > Math.floor((i * suns) / 72); const [ax, ay] = polar(c, c, r + 4, i * 5); const [bx, by] = polar(c, c, long ? r + (i % 2 ? 11 : 18) : r + 6, i * 5);
    rays += line(ax, ay, bx, by, long ? 'cos-ln hi' : 'cos-ln faint');
  }
  let hatch = '';
  for (let k = -r; k <= r; k += 2.6) { const half = Math.sqrt(Math.max(0, r * r - k * k)); hatch += `M${f(c - half)} ${f(c + k)}H${f(c + half)}`; }
  const craters = [[68, 42, 5], [74, 66, 3.4], [58, 76, 4.4], [62, 56, 2.2], [49, 45, 3], [79, 52, 2], [44, 68, 2.4]]
    .map(([a, b, s]) => circle(a!, b!, s!, 'cos-crater') + `<path class="cos-crater shade" d="M${f(a! - s!)} ${f(b!)}A${f(s!)} ${f(s!)} 0 0 0 ${f(a!)} ${f(b! + s!)}"/>`).join('');
  return svg('0 0 120 120', `<g class="cos-turn" style="--d:120s">${rays}</g>${circle(c, c, r, 'cos-knock')}<path class="cos-tick" d="${hatch}"/><g class="cos-wax"><path class="cos-moon" d="${lit}"/>${craters}</g>${circle(c, c, r, 'cos-ln bold')}`, 'cos-phase');
}

/** A balance of the Scales: the heavier pan hangs lower. */
function balance(x: Ctx): string {
  const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const sum = Math.max(1, a + d);
  const tilt = ((d - a) / sum) * 17; const rad = (tilt * Math.PI) / 180; const L = 40;
  const end = (side: -1 | 1) => [60 + side * L * Math.cos(rad), 22 + side * L * Math.sin(rad)] as const;
  const pan = (side: -1 | 1, value: number, filled: boolean) => {
    const [px, py] = end(side); const by = py + 34;
    let load = ''; const n = value > 0 ? Math.max(1, Math.round((value / Math.max(a, d, 1)) * 15)) : 0;
    let k = 0;
    for (const row of [5, 4, 3, 2, 1]) {
      for (let i = 0; i < row && k < n; i++, k++) {
        const sx = px - (row - 1) * 2.7 + i * 5.4; const sy = by - 3 - (5 - row) * 4.6;
        load += filled ? star(sx, sy, 3, 'cos-dot hi', 4, 0.36) : circle(sx, sy, 1.9, 'cos-ln bold');
      }
    }
    return `<g class="cos-hang">${circle(px, py, 1.4, 'cos-dot')}${line(px, py, px - 16, by, 'cos-ln')}${line(px, py, px + 16, by, 'cos-ln')}<path class="cos-ln bold" d="M${f(px - 17)} ${f(by)}Q${f(px)} ${f(by + 11)} ${f(px + 17)} ${f(by)}Z"/><g class="cos-rise" style="--i:4">${load}</g></g>`;
  };
  let scale = ''; for (let i = -6; i <= 6; i++) { const [ax, ay] = polar(60, 22, 17, i * 4.5); const [bx, by] = polar(60, 22, i % 3 ? 19 : 20.6, i * 4.5); scale += line(ax, ay, bx, by, 'cos-tick'); }
  const [lx, ly] = end(-1); const [rx, ry] = end(1);
  const stand = line(60, 22, 60, 84, 'cos-ln bold') + line(57.6, 30, 57.6, 82, 'cos-ln') + line(62.4, 30, 62.4, 82, 'cos-ln') + `<path class="cos-ln bold" d="M42 90Q60 78 78 90Z"/>` + line(36, 90, 84, 90, 'cos-ln');
  const beam = `<g class="cos-beam">${line(lx, ly, rx, ry, 'cos-ln heavy')}</g>`;
  return svg('0 0 120 94', `${stand}${scale}${pan(-1, a, true)}${pan(1, d, false)}${beam}<g>${line(60, 22, ...polar(60, 22, 16, tilt), 'cos-ln hi bold')}${star(...polar(60, 22, 14.5, tilt), 3.4, 'cos-dot hi', 4, 0.3)}</g>${circle(60, 22, 3, 'cos-knock')}${circle(60, 22, 1, 'cos-dot')}`);
}

/** A comet whose tail carries what the commit added (solid) and took away (broken). */
function comet(x: Ctx, g: NonNullable<Stats['code.biggest']>): string {
  const sum = Math.max(1, g.additions + g.deletions); const solid = Math.max(1, Math.min(13, Math.round((g.additions / sum) * 14)));
  const hx = 26; const hy = 58; let tail = '';
  for (let i = 0; i < 14; i++) {
    const t = i / 13 - 0.5; const ex = 116 - Math.abs(t) * 26 - (i % 3) * 3; const ey = 16 + t * 46;
    tail += `<path class="cos-ln ${i < solid ? 'hi' : 'dash'}" d="M${f(hx + 3)} ${f(hy - 2 + t * 9)}Q${f(64 + t * 6)} ${f(hy - 26 + t * 30)} ${f(ex)} ${f(ey)}"/>`;
  }
  const r = rng(hashStr(g.sha)); let bits = '';
  for (let i = 0; i < Math.min(40, g.files); i++) { const t = r(); const px = 40 + t * 70; const py = hy - 8 - t * 40 + (r() - 0.5) * (8 + t * 30); bits += star(px, py, 1 + r() * 1.3, 'cos-dot cos-tw', 4, 0.3, ` style="--i:${i % 9}"`); }
  let coma = ''; for (const k of [7.5, 10.5, 14]) coma += circle(hx, hy, k, k === 7.5 ? 'cos-ln bold' : 'cos-ln faint');
  const body = circle(hx, hy, 14, 'cos-hit') + coma + star(hx, hy, 13, 'cos-dot', 8, 0.18) + circle(hx, hy, 4.6, 'cos-sun') + circle(hx, hy, 4.6, 'cos-ln bold');
  let sky = ''; for (const [a, b] of [[14, 20], [34, 12], [96, 62], [110, 46], [60, 70], [82, 74], [10, 40]]) sky += star(a!, b!, 1.7, 'cos-dot', 4, 0.26);
  return svg('0 0 120 80', `<g class="cos-fly">${tail}${bits}${spot(x, 'commit:biggest', g.message, body)}</g>${sky}`, '', ' role="group" aria-label="' + esc(x.t('slide.biggest')) + '"');
}

/** Squarified split of the plate among shares, so no region of the sky ends up a sliver. */
function regions(parts: number[], x: number, y: number, w: number, h: number): [number, number, number, number][] {
  if (parts.length <= 1) return parts.length ? [[x, y, w, h]] : [];
  const sum = total(parts); let k = 1; let acc = parts[0]!;
  while (k < parts.length - 1 && Math.abs(acc + parts[k]! - sum / 2) < Math.abs(acc - sum / 2)) acc += parts[k++]!;
  const share = acc / sum; const a = parts.slice(0, k); const b = parts.slice(k);
  return w >= h
    ? [...regions(a, x, y, w * share, h), ...regions(b, x + w * share, y, w * (1 - share), h)]
    : [...regions(a, x, y, w, h * share), ...regions(b, x, y + h * share, w, h * (1 - share))];
}

/** The oval chart of the whole sky: longitude the day of the period, latitude the hour, a star every day with commits. */
function allSky(x: Ctx, tall: boolean): string {
  const rx = tall ? 58 : 102; const ry = tall ? 92 : 56; const cx = rx + (tall ? 19 : 4); const cy = ry + 9;
  const W = cx + rx + (tall ? 3 : 4); const H = cy * 2;
  const months = periodMonths(x.b); const startMs = Date.parse(`${months[0]}-01T00:00:00Z`);
  const [ly, lm] = months[months.length - 1]!.split('-').map(Number) as [number, number];
  const span = Math.max(1, Date.UTC(ly, lm, 1) - startMs);
  const half = (v: number) => Math.sqrt(Math.max(0, 1 - v * v));
  // `t`: place in the period (0 to 1); `v`: across the other axis (-1 to 1). Upright, the year runs from top to bottom.
  const at = (t: number, v: number): [number, number] => (tall ? [cx + v * half(2 * t - 1) * rx, cy + (2 * t - 1) * ry] : [cx + (2 * t - 1) * half(v) * rx, cy + v * ry]);
  const curve = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${f(a)} ${f(b)}`).join('');
  let grid = ''; let labels = '';
  months.forEach((m, i) => {
    const t = (Date.parse(`${m}-01T00:00:00Z`) - startMs) / span;
    if (i) grid += curve(Array.from({ length: 25 }, (_, k) => at(t, k / 12 - 1)));
  });
  months.forEach((m, i) => {
    const t = (Date.parse(`${m}-01T00:00:00Z`) - startMs) / span; const next = months[i + 1];
    const mid = (t + (next ? (Date.parse(`${next}-01T00:00:00Z`) - startMs) / span : 1)) / 2;
    const name = monthName(x.locale, m).replace('.', '');
    if (tall) labels += text(4, cy + (2 * mid - 1) * ry + 1.6, name, 'cos-mo', ' style="text-anchor:start"');
    else if (i % 2 === 0) { const [px] = at(mid, 0); labels += text(px, cy + ry + 8, name, 'cos-mo'); }
  });
  let hours = '';
  for (const hour of [6, 12, 18]) {
    const v = hour / 12 - 1;
    grid += curve(Array.from({ length: 41 }, (_, k) => at(k / 40, v)));
    const [hx, hy] = tall ? [cx + v * rx, cy - ry - 2.4] : [cx + rx * half(v) + 1.5, cy + v * ry + 1.6];
    hours += text(hx, hy, `${hour} h`, 'cos-num', tall ? '' : ' style="text-anchor:start"');
  }
  const h = x.s['rhythm.hours']; const sum = total(h) || 1; const r = rng(hashStr(x.b.person.id));
  const days = Object.entries(x.s['calendar.days']).filter(([, v]) => v > 0).sort((a, b) => a[0].localeCompare(b[0]));
  const max = Math.max(1, ...days.map(([, v]) => v));
  let stars = '';
  for (const [iso, v] of days) {
    let u = r() * sum; let hour = 0; while (hour < 23 && u >= (h[hour] ?? 0)) { u -= h[hour] ?? 0; hour++; }
    const t = Math.min(1, Math.max(0, (Date.parse(`${iso}T00:00:00Z`) - startMs + 43200000) / span));
    const [px, py] = at(t, ((hour + r()) / 24) * 1.86 - 0.93);
    const size = Math.sqrt(v / max);
    const mark = size > 0.72 ? star(px, py, 1.6 + size * 3, 'cos-dot hi', 4, 0.3) : circle(px, py, 0.5 + size * 1.7, 'cos-dot');
    stars += spot(x, `day:${iso}`, `${dayLabel(x.locale, iso)} · ${x.t('u.commits', { n: v })}`, circle(px, py, 2.6, 'cos-hit') + mark);
  }
  return svg(`0 0 ${W} ${H + (tall ? 0 : 6)}`,
    `<ellipse class="cos-ln bold" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/><ellipse class="cos-ln" cx="${cx}" cy="${cy}" rx="${rx + 2}" ry="${ry + 2}"/><path class="cos-ln faint" d="${grid}"/>${labels}${hours}<g class="cos-rise" data-rove style="--i:4">${stars}</g>`,
    tall ? 'cos-tall' : 'cos-flat', ` role="group" aria-label="${esc(x.t('cos.print.alt'))}"`);
}

/** The name of an archetype with its modifier, if any. */
function archetypeName(x: Ctx): { name: string; mod: string } {
  const a = x.b.profile.archetype; const m = x.b.profile.modifier;
  return { name: a ? label(x, 'archetype.' + a.id, a.id) : '', mod: a && m ? label(x, 'modifier.' + m, m) : '' };
}

const screens: DesignModule['screens'] = {
  open: (x) => A(`<header class="cos-title cos-in" style="--i:0"><p class="cos-k"><span>${esc(x.t('cos.open.k'))}</span></p><p class="cos-say say">${esc(x.t('cos.open.say'))}</p><p class="cos-year huge">${esc(x.b.period.label)}</p></header>`)
    + V(fig(armillary(x)))
    + B(`<div class="cos-by"><p class="cos-in" style="--i:5"><i>${esc(x.t('cos.open.by'))}</i><b>${esc(x.name)}</b></p><p class="cos-foot cos-in" style="--i:7" data-more><span class="on-tap">${esc(x.t('cos.open.foot', tapVars(x)))}</span><span class="on-side">${esc(x.t('cos.open.footSide'))}</span></p></div>`),

  calendar: (x) => {
    const bz = x.s['calendar.busiest'];
    const key = `<p class="cos-key cos-in" style="--i:5">${[1.6, 2.6, 3.8].map((r, i) => `<span>${svg('-6 -6 12 12', i === 2 ? star(0, 0, 5.6, 'cos-dot', 4, 0.36) : circle(0, 0, r, 'cos-dot'))}</span>`).join('')}<span class="t">${esc(x.t('cos.calendar.key'))}</span></p>`;
    return A(head(x, 'calendar', esc(x.t('cos.calendar.say'))))
      + V(fig(wheel(x)))
      + B(key + (bz ? note(`<i>${esc(x.t('cos.calendar.busiest'))}</i> <b class="cos-nw">${esc(`${dayLabel(x.locale, bz.date)} · ${x.t('u.commits', { n: bz.commits })}`)}</b>`, 7, 'cos-mark') : ''));
  },

  commits: (x) => {
    const { html, best } = orbit(x); const n = x.s['volume.commits'];
    return A(head(x, 'commits', esc(x.t('cos.commits.say')), `<p class="cos-big huge" data-replay>${num(x, n)}</p><p class="cos-unit">${esc(x.t(n === 1 ? 'cos.commits.unit1' : 'cos.commits.unit'))}</p>`))
      + V(fig(html))
      + B(`<div class="cos-side">${legend([
        ...(x.s['volume.perDay'] > 0 ? [{ mark: 'I', name: x.t('cos.commits.perDay'), value: x.d(x.s['volume.perDay']) }] : []),
        { mark: x.s['volume.perDay'] > 0 ? 'II' : 'I', name: x.t('cos.commits.repos'), value: x.n(x.s['volume.repos']) },
        ...(best ? [{ mark: x.s['volume.perDay'] > 0 ? 'III' : 'II', name: x.t('cos.commits.best'), value: esc(best) }] : []),
      ])}${more(x, 'commits', 7)}</div>`);
  },

  streak: (x) => {
    const n = x.s['streak.longest']; const { html, before } = constellation(x);
    const range = x.s['streak.start'] && x.s['streak.end'] ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return A(head(x, 'streak', esc(x.t('cos.streak.say')), `<p class="cos-big huge">${num(x, n)}</p><p class="cos-unit">${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</p>`))
      + V(fig(html))
      + B((before ? note(esc(x.t('s.streak.before', { n: before })), 5) : '') + (range ? note(`<b>${esc(range)}</b>`, 6) : '') + more(x, 'streak', 7));
  },

  clock: (x) => A(head(x, 'clock', `${esc(x.t('cos.clock.say'))} <em>${x.s['rhythm.peakHour']}:00</em>`))
    + V(fig(sunPath(x)))
    + B(`<p class="cos-key cos-in" style="--i:6"><span>${svg('-6 -6 12 12', star(0, 0, 5.4, 'cos-dot hi', 8, 0.45))}</span><span class="t">${esc(x.t('cos.clock.key'))}</span></p>` + note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) })), 7)),

  chrono: (x) => {
    const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
    const share = pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct });
    const times = [['I', x.t('s.chrono.earliest'), x.s['rhythm.earliest']], ['II', x.t('s.chrono.latest'), x.s['rhythm.latest']]].filter((r) => r[2]) as string[][];
    return A(head(x, 'chrono', esc(x.t('cos.chrono.' + kind))))
      + V(fig(`<div class="cos-moonbox" data-replay aria-label="${esc(share)}">${phase(pct)}</div>`))
      + B(`<p class="cos-share cos-in" style="--i:5">${esc(share)}</p>` + (times.length ? legend(times.map(([mark, name, value]) => ({ mark: mark!, name: name!, value: esc(value!) }))) : ''));
  },

  lines: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const net = x.s['volume.net'];
    const side = (mark: string, name: string, v: number, pre: string, i: number) => `<div class="cos-in" style="--i:${i}"><p class="v">${num(x, v, '', pre)}</p><p class="n">${mark}<span>${esc(name)}</span></p></div>`;
    return A(head(x, 'lines', esc(x.t('cos.lines.say'))))
      + V(fig(balance(x)) + `<div class="cos-pans">${side(svg('-6 -6 12 12', star(0, 0, 5.6, 'cos-dot hi', 4, 0.36)), x.t('cos.lines.added'), a, '+', 3)}${side(svg('-6 -6 12 12', circle(0, 0, 3.6, 'cos-ln bold')), x.t('cos.lines.deleted'), d, '−', 4)}</div>`)
      + B(`<div class="cos-side">${note(`<i>${esc(x.t('s.lines.net'))}</i> <b class="cos-net">${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b>`, 6, 'cos-mark')}${more(x, 'lines', 7)}</div>`);
  },

  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    return A(head(x, 'biggest', esc(x.t('cos.biggest.say'))))
      + V(fig(comet(x, g)) + `<button type="button" class="cos-obs cos-in" style="--i:3"${dd(x, 'commit:biggest')}><q title="${esc(g.message)}">${esc(g.message)}</q><span title="${esc(g.repo)}">${esc(g.repo)}</span><span>${esc(`${g.sha} · ${dayLabel(x.locale, g.date)}`)}</span></button>`)
      + B(legend([
        { mark: 'I', name: x.t('s.lines.added'), value: num(x, g.additions, '', '+') },
        { mark: 'II', name: x.t('s.lines.deleted'), value: num(x, g.deletions, '', '−') },
        { mark: 'III', name: x.t(g.files === 1 ? 'cos.biggest.file' : 'cos.biggest.files'), value: num(x, g.files) },
      ]));
  },

  words: (x) => {
    const w = x.s['text.words'].slice(0, 12); const max = Math.max(1, ...w.map((v) => v.count)); const top = w[0]!;
    const rows = w.map((v, i) => {
      const size = Math.sqrt(v.count / max);
      return `<li class="cos-in" style="--i:${i + 1}"><button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}"><span class="g">${GREEK[i]}</span><span class="s">${svg('-10 -10 20 20', size > 0.6 ? star(0, 0, 4 + size * 5.6, 'cos-dot', 8, 0.4) : circle(0, 0, 1.6 + size * 5, 'cos-dot'))}</span><span class="n" title="${esc(v.word)}">${esc(v.word)}</span><span class="v">${x.n(v.count)}</span></button></li>`;
    }).join('');
    return A(head(x, 'words', `${esc(x.t('cos.words.say'))} <em>${esc(top.word)}</em>`))
      + V(fig(`<ol class="cos-cat" data-rove style="--rows:${Math.max(6, w.length)}">${rows}</ol>`, 'cos-catbox'))
      + B(note(esc(x.t(top.count === 1 ? 'cos.words.note1' : 'cos.words.note', { n: x.n(top.count) })), 9));
  },

  languages: (x) => {
    const langs = x.s['code.languages'].slice(0, 5);
    const rest = Math.max(0, 100 - total(langs.map((l) => l.pct)));
    const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
    const boxes = regions(parts.map((p) => Math.max(p.pct, 4)), 3, 3, 114, 114);
    const r = rng(hashStr(x.b.person.id) + 3);
    let map = '';
    parts.forEach((p, k) => {
      const [bx, by, bw, bh] = boxes[k]!; const mx = bx + bw / 2; const my = by + bh / 2;
      let sky = ''; const n = Math.max(1, Math.round(p.pct * 1.1));
      for (let i = 0; i < n; i++) {
        let px = bx + 2.4 + r() * Math.max(1, bw - 4.8); let py = by + 2.4 + r() * Math.max(1, bh - 4.8);
        if (Math.hypot(px - mx, py - my) < 8) { px = bx + 2.4 + r() * 3; py = by + 2.4 + r() * Math.max(1, bh - 4.8); }
        sky += i % 7 === 0 ? star(px, py, 2.4, 'cos-dot', 4, 0.3) : circle(px, py, 0.55 + r() * 0.5, 'cos-dot');
      }
      const fits = bw > 13 && bh > 13;
      const body = `<rect class="cos-region r${k}" x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}"/>${sky}${fits ? circle(mx, my, 6.4, 'cos-knock') + text(mx, my + 2.2, roman(k + 1), 'cos-rom') : ''}`;
      map += `<g class="cos-rise" style="--i:${k + 1}">${spot(x, p.key, `${p.name} · ${x.d(p.pct)} %`, body)}</g>`;
    });
    let frame = `<rect class="cos-ln bold" x="0" y="0" width="120" height="120" style="fill:none"/>`;
    let marks = ''; for (let i = 0; i <= 38; i++) { const v = 3 + i * 3; marks += `M${v} 0v3M${v} 117v3M0 ${v}h3M117 ${v}h3`; }
    frame += `<path class="cos-tick" d="${marks}"/>`;
    return A(head(x, 'languages', `<em>${esc(parts[0]!.name)}</em> ${esc(x.t('cos.languages.say'))}`))
      + V(fig(svg('-.5 -.5 121 121', map + frame, '', ` role="group" aria-label="${esc(x.t('slide.languages'))}"`)))
      + B(`<div class="cos-side">${legend(parts.map((p, k) => ({ mark: roman(k + 1), name: p.name, value: `${x.d(p.pct)}&#160;%`, ...(viewFor(x, p.key) ? { key: p.key } : {}) })), 'two')}${x.s['code.languagesEstimated'] ? note(esc(x.t('s.languages.estimated')), 9, 'small') : ''}</div>`);
  },

  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...r.map((v) => v.commits));
    const rows = r.map((v, i) => {
      const size = Math.sqrt(v.commits / max); const at = (v.commits / max) * 100;
      return `<li class="cos-in" style="--i:${i + 1}"><button type="button" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}"><span class="h"><span class="r">${roman(i + 1)}</span><span class="n" title="${esc(v.name)}">${esc(v.name)}</span><span class="v">${x.n(v.commits)}</span></span><span class="cos-scale"><span class="cos-rule"></span><span class="cos-run" style="width:${f(at)}%"></span><span class="cos-mag" style="left:${f(at)}%;--s:${f(0.45 + size * 0.55)}">${svg('-12 -12 24 24', (i === 0 ? circle(0, 0, 11, 'cos-ln hi') : '') + star(0, 0, 9, i === 0 ? 'cos-dot hi' : 'cos-dot', i < 2 ? 8 : 4, i < 2 ? 0.42 : 0.3))}</span></span></button></li>`;
    }).join('');
    return A(head(x, 'repos', esc(x.t(r.length === 1 ? 'cos.repos.say1' : 'cos.repos.say'))))
      + V(fig(`<ol class="cos-mags" data-rove>${rows}</ol>`, 'cos-listbox'))
      + B(note(esc(x.t('cos.repos.note')), 8));
  },

  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number; const n = x.s['delivery.pipelines'] as number; const fixed = x.s['delivery.fixed'] ?? 0;
    const bad = Math.max(0, Math.min(1, (100 - pct) / 100));
    // Distance between the centres of two equal discs whose overlap is the share that failed.
    const R = 21; let lo = 0; let hi = 2 * R;
    for (let i = 0; i < 40; i++) { const d = (lo + hi) / 2; const area = (2 * R * R * Math.acos(d / (2 * R)) - (d / 2) * Math.sqrt(4 * R * R - d * d)) / (Math.PI * R * R); if (area > bad) lo = d; else hi = d; }
    const d = bad > 0 ? lo : 2 * R + 5; const [mx, my] = polar(52, 56, d, 52);
    let rays = ''; for (let i = 0; i < 96; i++) { const [ax, ay] = polar(52, 56, R + 3, i * 3.75); const [bx, by] = polar(52, 56, R + (i % 4 === 0 ? 24 : i % 2 ? 9 : 15), i * 3.75); rays += line(ax, ay, bx, by, 'cos-ln hi'); }
    const drawing = svg('0 0 120 108', `<g class="cos-turn" style="--d:100s;transform-origin:52px 56px">${rays}</g>${circle(52, 56, R, 'cos-sun')}${circle(52, 56, R, 'cos-ln bold')}${circle(52, 56, R - 3, 'cos-ln faint')}<g class="cos-moonin">${circle(mx, my, R, 'cos-knock')}${circle(mx, my, R, 'cos-ln bold')}<path class="cos-tick" d="${Array.from({ length: 13 }, (_, i) => { const k = -R + 3 + i * 3; const h = Math.sqrt(Math.max(0, R * R - k * k)) - 0.6; return `M${f(mx - h)} ${f(my + k)}H${f(mx + h)}`; }).join('')}"/></g>`);
    const items = [{ mark: 'I', name: x.t('cos.pipes.total'), value: x.n(n), ...(viewFor(x, 'pipes') ? { key: 'pipes' } : {}) }, ...(fixed ? [{ mark: 'II', name: x.t('cos.pipes.fixed'), value: x.n(fixed) }] : [])];
    return A(head(x, 'pipes', `<span class="cos-lead" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</span> ${esc(x.t('cos.pipes.say'))}`))
      + V(fig(drawing))
      + B(`<div class="cos-side">${note(esc(x.t(bad > 0 ? 'cos.pipes.note' : 'cos.pipes.clear')), 5)}${legend(items)}</div>`);
  },

  net: (x) => {
    const people = collaborators(x);
    const cx = 60; const cy = 60; let radius = 12; let rings = ''; let planets = '';
    people.forEach((p, i) => {
      // The nearer the closer, and never two orbits on top of each other.
      radius = Math.max(radius + (i ? 6.6 : 2), 17 + (1 - p.closeness) * 40);
      const rx = Math.min(radius, 56); const ry = rx;
      const a = ((-62 + i * 137.5) * Math.PI) / 180; const px = cx + rx * Math.cos(a); const py = cy + ry * Math.sin(a);
      const size = 3.6 + p.closeness * 2.6;
      rings += `<ellipse class="cos-ln cos-rise" style="--i:${i};stroke-width:${f(0.3 + p.closeness * 0.9)}" cx="${cx}" cy="${cy}" rx="${f(rx)}" ry="${f(ry)}"/>`;
      const body = circle(px, py, Math.max(size, 5), 'cos-hit') + circle(px, py, size, 'cos-knock') + circle(px, py, size, 'cos-ln bold') + text(px, py + 1.75, roman(i + 1), 'cos-rom');
      planets += `<g class="cos-pop" style="--i:${i + 2};transform-origin:${f(px)}px ${f(py)}px">${spot(x, `person:${p.login}`, `${p.login} · ${x.t('u.interactions', { n: p.count })}`, body)}</g>`;
    });
    let sun = circle(cx, cy, 7.4, 'cos-sun');
    for (let i = 0; i < 24; i++) { const [ax, ay] = polar(cx, cy, 8.4, i * 15); const [bx, by] = polar(cx, cy, i % 2 ? 10 : 11.6, i * 15); sun += line(ax, ay, bx, by, 'cos-ln hi'); }
    sun += text(cx, cy + 1.6, x.t('s.net.me'), 'cos-me');
    const drawing = svg('0 0 120 120', `${rings}${sun}<g data-rove>${planets}</g>`, '', ` role="group" aria-label="${esc(x.t('s.net.alt'))}"`);
    return A(head(x, 'net', esc(x.t(people.length ? 'cos.net.say' : 'cos.net.alone'))))
      + V(fig(drawing))
      + B(`<div class="cos-side">${legend(people.map((p, i) => ({ mark: roman(i + 1), name: p.login, value: x.n(p.count), ...(viewFor(x, `person:${p.login}`) ? { key: `person:${p.login}` } : {}) })), people.length < 2 || people.some((p) => p.login.length > 12) ? '' : 'two')}${people.length ? note(esc(x.t('cos.net.note')), 9, 'small') : ''}</div>`);
  },

  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0;
    const max = Math.max(1, g, r);
    const R = (v: number) => 6 + Math.sqrt(v / max) * 13;
    // The barycentre sits nearer the heavier of the two.
    const m1 = g + max * 0.18; const m2 = r + max * 0.18; const D = 60; const d1 = (D * m2) / (m1 + m2); const d2 = D - d1;
    const bx = 60 - (d2 - d1) / 2; const cy = 40; const x1 = bx - d1; const x2 = bx + d2;
    const body = (px: number, v: number, cls: string) => {
      const size = R(v); let rays = '';
      for (let i = 0; i < 16; i++) { const [ax, ay] = polar(px, cy, size + 1.6, i * 22.5); const [ex, ey] = polar(px, cy, size + (i % 2 ? 4 : 6.4), i * 22.5); rays += line(ax, ay, ex, ey, `cos-ln ${cls === 'a' ? 'hi' : ''}`); }
      return `<g class="cos-pop" style="transform-origin:${f(px)}px ${cy}px;--i:${cls === 'a' ? 1 : 3}">${spot(x, 'reviews', `${x.n(v)} · ${x.t(cls === 'a' ? 's.reviews.given' : 's.reviews.received')}`, circle(px, cy, size + 6.4, 'cos-hit') + rays + (cls === 'a' ? circle(px, cy, size, 'cos-sun') + circle(px, cy, size, 'cos-ln bold') : circle(px, cy, size, 'cos-knock') + circle(px, cy, size, 'cos-ln bold') + circle(px, cy, size * 0.66, 'cos-ln') + circle(px, cy, size * 0.3, 'cos-dot')))}</g>`;
    };
    const orbits = `<ellipse class="cos-ln dash" cx="${f(bx)}" cy="${cy}" rx="${f(d1)}" ry="${f(d1 * 0.62)}"/><ellipse class="cos-ln dash" cx="${f(bx)}" cy="${cy}" rx="${f(d2)}" ry="${f(d2 * 0.62)}"/>`;
    const centre = line(bx - 3, cy, bx + 3, cy, 'cos-ln bold') + line(bx, cy - 3, bx, cy + 3, 'cos-ln bold') + circle(bx, cy, 1.6, 'cos-ln');
    const side = (v: number, key: string, mark: string) => `<div><p class="v">${num(x, v)}</p><p class="n">${mark}<span>${esc(x.t(key))}</span></p></div>`;
    const hours = x.s['collab.avgFirstReviewHours'];
    return A(head(x, 'reviews', esc(x.t(g === r ? 'cos.reviews.even' : g > r ? 'cos.reviews.more' : 'cos.reviews.less'))))
      + V(fig(svg('0 0 120 80', `${orbits}${line(x1, cy, x2, cy, 'cos-ln faint')}${centre}${body(x1, g, 'a')}${body(x2, r, 'b')}`, '', ' role="group" aria-label="' + esc(x.t('slide.reviews')) + '"')) + `<div class="cos-pans">${side(g, 's.reviews.given', svg('-6 -6 12 12', circle(0, 0, 4.6, 'cos-dot hi')))}${side(r, 's.reviews.received', svg('-6 -6 12 12', circle(0, 0, 4.2, 'cos-ln bold') + circle(0, 0, 1.6, 'cos-dot')))}</div>`)
      + B(`<div class="cos-side">${hours !== null && hours !== undefined ? note(`<i>${esc(x.t('cos.reviews.first'))}</i> <b>${esc(x.t('u.hours', { v: x.d(hours) }))}</b>`, 6, 'cos-mark') : ''}${more(x, 'reviews', 7)}</div>`);
  },

  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1); const delta = a ? Math.round(((b - a) / a) * 100) : 0; const same = a === b || (!!a && !delta);
      const change = same ? x.t('jx.same') : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      const pa = (a / max) * 100; const pb = (b / max) * 100;
      return `<li class="cos-in" style="--i:${i}"><button type="button" data-d="growth:${id}" aria-label="${esc(name)}"><span class="h"><span class="n">${esc(name)}</span><span class="v">${esc(change)}</span></span><span class="cos-scale"><span class="cos-rule"></span><span class="cos-move" style="left:${f(Math.min(pa, pb))}%;width:${f(Math.abs(pb - pa))}%"></span><span class="cos-mag cos-was" style="left:${f(pa)}%">${svg('-12 -12 24 24', circle(0, 0, 7, 'cos-knock') + circle(0, 0, 7, 'cos-ln bold'))}</span><span class="cos-mag cos-now" style="left:${f(pb)}%">${svg('-12 -12 24 24', star(0, 0, 11, 'cos-dot hi', 8, 0.42))}</span></span><span class="f"><span>${x.n(a)}${esc(unit)}</span><span aria-hidden="true">→</span><b>${x.n(b)}${esc(unit)}</b></span></button></li>`;
    };
    const names = [x.t(g.until ? 's.growth.p1' : 's.growth.h1'), x.t(g.until ? 's.growth.p2' : 's.growth.h2')];
    return A(head(x, 'growth', esc(x.t('cos.growth.say'))))
      + V(fig(`<ul class="cos-mags moves" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 1)}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 2)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 3)}</ul>`, 'cos-listbox'))
      + B(`<div class="cos-side"><p class="cos-key cos-in" style="--i:5"><span>${svg('-6 -6 12 12', circle(0, 0, 3.8, 'cos-ln bold'))}</span><span class="t">${esc(names[0]!)}</span><span>${svg('-6 -6 12 12', star(0, 0, 5.8, 'cos-dot hi', 8, 0.42))}</span><span class="t">${esc(names[1]!)}</span></p>${g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 6, 'small') : ''}</div>`);
  },

  badges: (x) => {
    const earned = x.b.profile.badges; const locked = lockedBadges(x); const count = earned.length + locked.length;
    const coin = (e: EarnedBadge | LockedBadge, name: string, i: number, lock: boolean) => {
      const m = badgeArt(x, e, name, lock);
      const ring = svg('-20 -20 40 40', lock ? circle(0, 0, 18, 'cos-ln dash') : circle(0, 0, 19, 'cos-ln bold') + circle(0, 0, 15.4, 'cos-ln') + ticks(0, 0, 15.4, 36, 1.8, 0));
      // A shape of its own sits inside the graduated ring.
      const mark = m.cls.includes(' mdl') ? `<span class="cos-mark${m.cls}"${m.attr}>${m.inner}</span>` : m.inner;
      return `<button type="button" class="cos-medal${lock ? ' lock' : ''}" style="--i:${i}" data-d="badge:${esc(e.id)}" title="${esc(name)}"><span class="d${m.cls.includes(' mdl') ? '' : m.cls}"${m.cls.includes(' mdl') ? '' : m.attr}>${ring}${mark}</span><span class="n">${esc(name)}</span></button>`;
    };
    const cells = [
      ...earned.map((e, i) => coin(e, label(x, 'badge.' + e.id, e.id), i, false)),
      ...locked.map((e, i) => coin(e, badgeName(x, e), earned.length + i, true)),
    ];
    const say = earned.length === 0 ? x.t('cos.badges.none') : earned.length === 1 ? x.t('cos.badges.one') : x.t('cos.badges.many', { n: earned.length });
    return A(head(x, 'badges', esc(say)))
      + V(fig(`<div class="cos-medals" data-rove data-size="${badgeSize(count)}">${cells.join('')}</div>`, 'cos-medalbox'))
      + B(note(esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all')), 8));
  },

  print: (x) => {
    const n = x.s['volume.commits'];
    return A(head(x, 'print', esc(n === 1 ? x.t('cos.print.say1') : x.t('cos.print.say', { n: x.n(n) }))))
      + V(fig(allSky(x, true) + allSky(x, false), 'cos-skybox'))
      + B(note(esc(x.t('cos.print.foot')), 7, 'small'));
  },

  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const { name, mod } = archetypeName(x);
    const c = CONSTELLATIONS[figureName(a.id, a.emblem)]!;
    const at = (i: number) => [30 + c.stars[i]![0] * 1.4, 30 + c.stars[i]![1] * 1.4] as const;
    const lines = c.lines.map(([p, q], i) => { const [ax, ay] = at(p); const [bx, by] = at(q); return line(ax, ay, bx, by, 'cos-ln bold cos-draw', ` style="--i:${i};transform-origin:${f(ax)}px ${f(ay)}px"`); }).join('');
    const stars = c.stars.map(([, , mag], i) => {
      const [px, py] = at(i); const r = [0, 8.4, 6, 4.2, 3][mag]!;
      return `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${circle(px, py, r * 0.75, 'cos-knock')}${star(px, py, r, mag === 1 ? 'cos-dot hi' : 'cos-dot', mag <= 2 ? 8 : 4, mag <= 2 ? 0.4 : 0.34)}${mag <= 2 ? text(px + r * 0.9 + 1.6, py - r * 0.5, GREEK[i % GREEK.length]!, 'cos-gk') : ''}</g>`;
    }).join('');
    let grid = circle(100, 100, 97, 'cos-ln bold') + circle(100, 100, 92, 'cos-ln') + ticks(100, 100, 92, 72, 2.5, 6) + circle(100, 100, 62, 'cos-ln faint') + circle(100, 100, 32, 'cos-ln faint');
    for (let i = 0; i < 8; i++) { const [ax, ay] = polar(100, 100, 32, i * 45 + 22.5); const [bx, by] = polar(100, 100, 92, i * 45 + 22.5); grid += line(ax, ay, bx, by, 'cos-ln faint'); }
    const chart = `<button type="button" class="fig" aria-label="${esc(name)}">${svg('0 0 200 200', `<g class="cos-turn" style="--d:140s">${grid}</g>`, 'cos-field')}<span class="cos-art${a.image ? ' picture' : ''}">${archetypeArt(x, name)}</span>${a.image ? '' : svg('0 0 200 200', `${lines}${stars}`, 'cos-const')}</button>`;
    const rows = traits(x.s).map(([id, v], i) => `<li class="cos-in" style="--i:${i + 4}"><button type="button" data-d="trait:${id}"><span class="n">${esc(x.t('trait.' + id))}</span><span class="m">${Array.from({ length: 5 }, (_, k) => svg('-6 -6 12 12', k < Math.round(v / 20) ? star(0, 0, 5.6, 'cos-dot hi', 4, 0.36) : circle(0, 0, 1.2, 'cos-dot'))).join('')}</span><span class="v">${v}</span></button></li>`).join('');
    return A(head(x, 'archetype', `${esc(name)}`, mod ? `<p class="cos-mod">${esc(mod)}</p>` : ''))
      + V(fig(chart))
      + B(`<ul class="cos-traits" data-rove>${rows}</ul>`);
  },

  share: (x) => {
    const { name, mod } = archetypeName(x); const full = [name, mod].filter(Boolean).join(' ');
    const ring = `${x.t('cos.share.seal')} · ${x.b.period.label} · `.toUpperCase().repeat(2);
    let burst = ''; for (let i = 0; i < 48; i++) { const [ax, ay] = polar(100, 100, i % 2 ? 62 : 58, i * 7.5); const [bx, by] = polar(100, 100, i % 2 ? 68 : 72, i * 7.5); burst += line(ax, ay, bx, by, 'cos-ln hi'); }
    const seal = svg('0 0 200 200', `<defs><path id="cos-seal" d="M100 100m-82 0a82 82 0 1 1 164 0a82 82 0 1 1 -164 0"/></defs><g class="cos-turn" style="--d:90s">${circle(100, 100, 97, 'cos-ln bold')}${circle(100, 100, 93, 'cos-ln')}${circle(100, 100, 76, 'cos-ln')}<text class="cos-ring" textLength="508" lengthAdjust="spacing"><textPath href="#cos-seal">${esc(ring)}</textPath></text></g>${burst}${circle(100, 100, 52, 'cos-ln bold')}${circle(100, 100, 49, 'cos-ln faint')}${star(100, 70, 9, 'cos-dot hi', 8, 0.4)}<text class="cos-mid" x="100" y="110" ${x.b.period.label.length > 4 ? 'textLength="84" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(x.b.period.label)}</text>${line(76, 120, 124, 120, 'cos-ln')}${star(100, 133, 4, 'cos-dot', 4, 0.3)}${star(86, 130, 2.6, 'cos-dot', 4, 0.3)}${star(114, 130, 2.6, 'cos-dot', 4, 0.3)}`, 'cos-sealsvg');
    const entry = (mark: string, k: string, v: string, i: number, cls = '') => `<li class="cos-in ${cls}" style="--i:${i}"><span class="m">${mark}</span><span class="n">${esc(x.t(k))}</span><span class="v">${v}</span></li>`;
    return A(head(x, 'share', esc(x.t('cos.share.say')), `<p class="cos-mod">${esc(x.name)}</p>`))
      + V(fig(seal))
      + B(`<ol class="cos-colophon">${entry('I', 's.share.commits', x.n(x.s['volume.commits']), 3)}${entry('II', 's.share.days', x.n(x.s['volume.activeDays']), 4)}${full ? entry('III', 'cos.share.arch', esc(full), 5, 'wide') : ''}</ol>`);
  },
};
export default screens;
