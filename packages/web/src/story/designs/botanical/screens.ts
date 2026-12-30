/** Every screen as a plate of a herbarium: leaves, branches, seeds, roots and the rings of a trunk. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../types';
import type { Ctx } from '../../ctx';
import { figureSvg } from '../../figures';
import { esc, rv } from '../../util';
import { A, V, B, dd, more, chronoKind, traits, collaborators, badgeCells, addDays, dayLabel, label, monthName, periodMonths, streakDots, viewFor } from '../../screens/parts';
import { art, at, bloom, f, fern, grow, leaf, place, rand, ring, roots, seed, sprig, stem, tangent, type Curve, type Kind, type Rand } from './flora';

const commits = (x: Ctx, n: number) => x.t('u.commits', { n });
const monthly = (x: Ctx) => {
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  return periodMonths(x.b).map((ym) => ({ ym, v: by.get(ym) ?? 0 }));
};
const month = (x: Ctx, ym: string): string => esc(monthName(x.locale, ym).replace('.', ''));
const plural = (n: number, key: string): string => `${key}_${n === 1 ? 'one' : 'other'}`;

/** The heading of a plate: a ruled caption and a headline in two hands. */
const head = (x: Ctx, key: string, first: string, second: string): string =>
  `<p class="bo-k fi"><span>${esc(x.t(key))}</span></p><h4 class="say bo-h">${rv(esc(first), 0)}${second ? rv(`<em>${esc(second)}</em>`, 1) : ''}</h4>`;

/** A drawing of fixed proportions that fills what it is given, with its labels placed by the units of the drawing. */
function plate(w: number, h: number, body: string, labels: string, cls: string, attrs = 'aria-hidden="true"'): string {
  return `<div class="bo-fit ${cls}"><div class="bo-plate" style="--w:${w};--h:${h}"><svg viewBox="0 0 ${w} ${h}" ${attrs}>${body}</svg>${labels}</div></div>`;
}
const spot = (w: number, h: number, px: number, py: number): string => `left:${f((px / w) * 100)}%;top:${f((py / h) * 100)}%`;
/** The two drawings of a screen: one for a phone held upright, one for a wide stage. */
const both = (narrow: string, wide: string): string => `<div class="bo-n">${narrow}</div><div class="bo-w">${wide}</div>`;

/** A plant that grows in from a corner, the size of its box. Only decoration. */
function corner(name: string, kind: Kind | 'fern', cls: string): string {
  const r = rand(name);
  let body = '';
  const curves: Curve[] = [[[-10, 410], [60, 300], [50, 150], [150, 40]], [[-10, 410], [90, 360], [210, 340], [350, 270]], [[-10, 410], [20, 330], [110, 270], [220, 220]]];
  curves.forEach((c, i) => {
    body += kind === 'fern' ? fern(c, 13, 92 - i * 16, r, i * 3)
      : sprig(c, { leaves: 7 - i, len: kind === 'lance' ? 120 - i * 14 : 98 - i * 12, w: kind === 'lance' ? 19 : kind === 'round' ? 44 : 34, kind, w0: 7 - i, i0: i * 3 }, r);
  });
  return art(`bo-corner ${cls}`, 400, 400, body, 'xMinYMax meet');
}

/** A card pasted on the sheet, its fields written by hand on ruled lines. */
const card = (rows: [string, string, string?][], extra = ''): string =>
  `<dl class="bo-card fi" style="--i:5">${extra}${rows.map(([k, v, cls]) => `<div${cls ? ` class="${cls}"` : ''}><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

/* ───── the opening: a climbing plant with a leaf for every month ───── */
function yearPlant(x: Ctx): string {
  const months = monthly(x); const max = Math.max(1, ...months.map((m) => m.v)); const r = rand(x.b.person.id + 'open');
  const W = 600; const H = 640;
  const trunk: Curve = [[300, 650], [235, 450], [375, 270], [295, 50]];
  let body = stem(trunk, 16, 3); let labels = '';
  const n = months.length;
  months.forEach((m, i) => {
    const t = 0.09 + (i / Math.max(1, n - 1)) * 0.86; const [px, py] = at(trunk, t); const s = i % 2 ? 1 : -1;
    const k = m.v ? 0.3 + 0.7 * Math.sqrt(m.v / max) : 0;
    const len = m.v ? 70 + 130 * k : 40; const angle = (s > 0 ? -24 : -156) + (r() - 0.5) * 12;
    body += place(px, py, angle, grow(m.v ? leaf(len, len * 0.27, { kind: 'ovate', bend: s * -len * 0.08 }) : `<path class="st thin" d="M0 0Q20 -6 40 0"/><circle class="bud" cx="40" r="6"/>`, i));
    const a = (angle * Math.PI) / 180; const tx = px + Math.cos(a) * (len + 34); const ty = py + Math.sin(a) * (len + 34);
    labels += `<span class="bo-tagm fi" style="${spot(W, H, tx, ty)};--i:${i}">${month(x, m.ym)}</span>`;
  });
  body += place(295, 50, -96, grow(bloom(34, 8, r), n));
  return plate(W, H, body, labels, 'bo-year');
}

/* ───── growth: the cut of a trunk, its heart the first half and its sapwood the second ───── */
function trunkCut(x: Ctx, g: NonNullable<Stats['growth']>): string {
  const r = rand(x.b.person.id + 'trunk'); const a = g.first.commits; const b = g.second.commits; const total = Math.max(1, a + b);
  const R = 430; const inner = R * Math.max(0.24, Math.min(0.93, Math.sqrt(a / total)));
  let body = `<path class="bark" d="${ring(500, 500, R + 46, 0.022, r)}"/><path class="sap" d="${ring(500, 500, R, 0.018, r)}"/>`;
  for (let i = 1; i < 7; i++) body += `<path class="yr out" d="${ring(500, 500, inner + ((R - inner) * i) / 7, 0.018, r)}"/>`;
  body += `<path class="heart" d="${ring(500, 500, inner, 0.024, r)}"/>`;
  for (let i = 1; i < 7; i++) body += `<path class="yr" d="${ring(500 - (7 - i) * 3, 500 + (7 - i) * 2, (inner * i) / 7, 0.03, r)}"/>`;
  let rays = '';
  for (let i = 0; i < 44; i++) { const an = (i / 44) * Math.PI * 2 + r() * 0.1; const d0 = 30 + r() * 120; const d1 = d0 + 60 + r() * (R - d0 - 70); rays += `M${f(500 + Math.cos(an) * d0)} ${f(500 + Math.sin(an) * d0)}L${f(500 + Math.cos(an) * d1)} ${f(500 + Math.sin(an) * d1)}`; }
  let bark = '';
  for (let i = 0; i < 90; i++) { const an = (i / 90) * Math.PI * 2 + r() * 0.05; bark += `M${f(500 + Math.cos(an) * (R + 8))} ${f(500 + Math.sin(an) * (R + 8))}L${f(500 + Math.cos(an + 0.02) * (R + 34 + r() * 10))} ${f(500 + Math.sin(an + 0.02) * (R + 34 + r() * 10))}`; }
  let checks = '';
  for (const [an, depth] of [[-0.35, 0.34], [2.3, 0.22]] as const) {
    const p = (a: number, d: number) => `${f(500 + Math.cos(a) * d)} ${f(500 + Math.sin(a) * d)}`;
    checks += `M${p(an - 0.04, R + 40)}L${p(an + 0.012, R * (1 - depth * 0.5))}L${p(an - 0.006, R * (1 - depth))}L${p(an + 0.02, R * (1 - depth * 0.4))}L${p(an + 0.05, R + 40)}Z`;
  }
  body += `<path class="ray" d="${rays}"/><path class="ray bk" d="${bark}"/><path class="crack" d="${checks}"/><circle class="pith" cx="500" cy="500" r="9"/><path class="mark" d="${ring(500, 500, inner, 0.024, rand(x.b.person.id + 'mark'))}"/>`;
  return `<svg class="bo-trunk" viewBox="0 0 1000 1000" aria-hidden="true"${dd(x, 'growth:commits')}><g class="spin">${body}</g></svg>`;
}

/* ───── commits: a stem per month rising from the soil ───── */
function stems(x: Ctx): string {
  const months = monthly(x); const max = Math.max(1, ...months.map((m) => m.v));
  return months.map((m, i) => {
    const r = rand(x.b.person.id + m.ym); const k = m.v / max; const top = 232 - (m.v ? 34 + 176 * k : 0); let body = '';
    if (m.v) {
      const c: Curve = [[40, 240], [26 + r() * 20, 240 - (240 - top) * 0.34], [52 - r() * 20, 240 - (240 - top) * 0.7], [40, top]];
      body = stem(c, 4.6, 1.4);
      const n = 3 + Math.round(10 * k);
      for (let j = 0; j < n; j++) {
        const t = 0.1 + (j / n) * 0.82; const [px, py] = at(c, t); const s = j % 2 ? 1 : -1;
        body += place(px, py, s > 0 ? -28 - r() * 16 : -152 + r() * 16, grow(leaf(40 - 10 * t, 13 - 3 * t, { kind: 'lance', detail: false, bend: s * -3 }), i + j / 3));
      }
      body += m.v === max ? place(40, top, -90, grow(bloom(17, 7, r), i + 4)) : place(40, top, -90, grow(leaf(22, 6, { detail: false }), i + 4));
    } else body = `<g transform="translate(40 233)">${seed(6, 8)}</g>`;
    const inner = `<svg viewBox="0 0 80 244" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${body}</svg><b>${month(x, m.ym)}</b><em>${x.n(m.v)}</em>`;
    return m.v > 0
      ? `<button type="button" class="stemm${m.v === max ? ' pk' : ''}" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${commits(x, m.v)}`)}">${inner}</button>`
      : `<span class="stemm nil">${inner}</span>`;
  }).join('');
}

/* ───── lines: the shoot is what was added, the roots what was removed ───── */
function shootAndRoot(x: Ctx): string {
  const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const max = Math.max(1, a, d);
  const up = a ? 0.35 + 0.65 * Math.sqrt(a / max) : 0; const dn = d ? 0.35 + 0.65 * Math.sqrt(d / max) : 0;
  const r = rand(x.b.person.id + 'lines'); const G = 390;
  let body = `<path class="soil" d="M-900 ${G}C-300 ${G - 14} 100 ${G + 10} 260 ${G}S700 ${G - 12} 1400 ${G + 4}V1400H-900Z"/>`;
  let grains = '';
  for (let i = 0; i < 90; i++) grains += `M${f(-200 + r() * 900)} ${f(G + 22 + r() * 300)}h.1`;
  body += `<path class="grain" d="${grains}"/>`;
  if (up) {
    const top = G - 350 * up; const c: Curve = [[250, G], [220, G - 120 * up], [290, G - 250 * up], [250, top]];
    body += sprig(c, { leaves: Math.round(5 + 9 * up), len: 70 + 56 * up, w: 25 + 14 * up, kind: 'ovate', w0: 14, from: 0.16, spread: 56 }, r);
    body += place(250, top, -92, grow(bloom(20 + 18 * up, 9, r), 16));
  }
  if (dn) {
    body += `<g class="rootsys">${roots(250, G - 2, 90, 88 * dn, 4, r, 13 * dn)}${roots(248, G + 4, 146, 72 * dn, 3, r, 8 * dn)}${roots(252, G + 4, 34, 72 * dn, 3, r, 8 * dn)}</g>`;
  }
  body += `<g transform="translate(250 ${G})">${seed(17, 22, 'sd big')}</g>`;
  return plate(500, 700, body, '', 'bo-lines');
}

/* ───── calendar: a flower head per month, a floret per day ───── */
function flowerHead(x: Ctx, ym: string, max: number): string {
  const [y, m] = ym.split('-').map(Number) as [number, number]; const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const bz = x.s['calendar.busiest']; let body = '<circle class="disc" r="46"/>'; let sum = 0;
  for (let k = 1; k <= len; k++) {
    const key = `${ym}-${String(k).padStart(2, '0')}`; const c = x.s['calendar.days'][key] ?? 0; sum += c;
    const a = k * 137.508; const d = 7.7 * Math.sqrt(k - 0.4); const px = Math.cos((a * Math.PI) / 180) * d; const py = Math.sin((a * Math.PI) / 180) * d;
    if (c > 0) {
      const l = Math.min(4, Math.ceil((c / max) * 4)); const s = 4.6 + l * 1.15;
      body += `<g class="petal l${l}${bz?.date === key ? ' busy' : ''}" transform="translate(${f(px)} ${f(py)}) rotate(${f(a % 360)})" role="button" aria-label="${esc(`${dayLabel(x.locale, key)} · ${commits(x, c)}`)}" data-d="day:${key}"><path d="M${f(-s)} 0C${f(-s * 0.6)} ${f(-s * 0.85)} ${f(s * 0.7)} ${f(-s * 0.7)} ${f(s * 1.15)} 0C${f(s * 0.7)} ${f(s * 0.7)} ${f(-s * 0.6)} ${f(s * 0.85)} ${f(-s)} 0Z"/></g>`;
    } else body += `<circle class="nil" cx="${f(px)}" cy="${f(py)}" r="1.9"/>`;
  }
  const name = month(x, ym);
  const svg = `<svg viewBox="-52 -52 104 104" role="group"><g class="head">${body}</g></svg>`;
  const foot = sum > 0 ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${commits(x, sum)}`)}">${name}</button>` : `<span class="mn">${name}</span>`;
  return `<div class="bo-head">${svg}${foot}</div>`;
}

/* ───── streak: a shoot that crosses the screen, a leaf for every day in a row ───── */
function shoot(x: Ctx, wide: boolean): string {
  const n = x.s['streak.longest']; const { first } = streakDots(n); const st0 = x.s['streak.start']; const count = Math.max(1, n - first + 1);
  const W = wide ? 1100 : 360; const H = 520; const r = rand(x.b.person.id + 'shoot');
  const parts: Curve[] = wide
    ? [[[-30, 510], [190, 500], [230, 130], [440, 150]], [[440, 150], [650, 170], [640, 420], [840, 340]], [[840, 340], [1000, 280], [940, 80], [1070, 50]]]
    : [[[40, 488], [330, 456], [340, 370], [200, 330]], [[200, 330], [40, 285], [30, 200], [160, 170]], [[160, 170], [300, 138], [300, 70], [240, 24]]];
  const on = (t: number): [Curve, number] => { const k = Math.min(parts.length - 1, Math.floor(t * parts.length)); return [parts[k]!, t * parts.length - k]; };
  let body = parts.map((c, k) => stem(c, (wide ? 17 : 11) - k * (wide ? 4 : 2.6), (wide ? 13 : 8.4) - k * (wide ? 4 : 2.6))).join('');
  // Tendrils curl off the shoot where the leaves leave room.
  for (const t of [0.2, 0.52, 0.8]) { const [c, u] = on(t); const [px, py] = at(c, u); const a = tangent(c, u); body += place(px, py, a + 100, '<path class="curl" d="M0 0C22 -4 38 6 36 20S18 32 16 22S24 14 28 19"/>'); }
  let labels = '';
  for (let k = 0; k < count; k++) {
    const i = first + k; const [c, u] = on(0.03 + (0.94 * (k + 0.5)) / count); const [px, py] = at(c, u); const side = k % 2 ? 1 : -1;
    const day = st0 ? addDays(st0, i - 1) : ''; const v = day ? (x.s['calendar.days'][day] ?? 0) : 0;
    const angle = tangent(c, u) + side * (64 + r() * 22); const len = (wide ? 58 : 34) + (wide ? 36 : 20) * Math.min(1, v / 8) + r() * 6;
    const blade = `<path class="hit" d="M0 0H${f(len)}"/>` + grow(leaf(len, len * 0.33, { kind: 'heart', bend: side * -len * 0.1, detail: wide && count < 30 }), k / 2);
    const g = `translate(${f(px)} ${f(py)}) rotate(${f(angle)})`;
    body += v > 0
      ? `<g class="day${i === n ? ' hot' : ''}" transform="${g}" role="button" aria-label="${esc(`${dayLabel(x.locale, day)} · ${commits(x, v)}`)}" data-d="day:${day}">${blade}</g>`
      : `<g class="day${i === n ? ' hot' : ''}" transform="${g}">${blade}</g>`;
    if (k === 0 || i === n || (i % 7 === 0 && n - i > 3 && k > 3)) {
      const a = (angle * Math.PI) / 180; const far = len + (wide ? 24 : 16);
      labels += `<span class="bo-hr${i === n ? ' pk' : ''}" style="${spot(W, H, Math.max(12, Math.min(W - 12, px + Math.cos(a) * far)), Math.max(10, Math.min(H - 10, py + Math.sin(a) * far)))}">${x.n(i)}</span>`;
    }
  }
  const [ex, ey] = at(parts[parts.length - 1]!, 1);
  body += place(ex, ey, -60, grow(bloom(wide ? 30 : 20, 8, r), count / 2));
  return plate(W, H, body, labels, `bo-shoot ${wide ? '' : 'tall'}`, 'role="group"');
}

/* ───── clock: a frond of twenty-four leaflets, one for each hour ───── */
function frond(x: Ctx, wide: boolean): string {
  const h = x.s['rhythm.hours']; const max = Math.max(1, ...h); const peak = x.s['rhythm.peakHour'];
  const W = wide ? 1000 : 360; const H = wide ? 520 : 540;
  const c: Curve = wide ? [[6, 300], [300, 215], [660, 235], [992, 290]] : [[205, 538], [150, 390], [215, 190], [172, 6]];
  let body = stem(c, wide ? 13 : 10, 2); let labels = '';
  for (let i = 0; i < 24; i++) {
    const v = h[i] ?? 0; const t = 0.045 + (i / 23) * 0.9; const [px, py] = at(c, t); const s = i % 2 ? 1 : -1;
    const angle = tangent(c, t) + s * (wide ? 74 : 72);
    const len = wide ? 40 + 168 * (v / max) : 24 + 104 * (v / max); const w = wide ? 25 : 15;
    const a = (angle * Math.PI) / 180; const tx = px + Math.cos(a) * (len + (wide ? 22 : 17)); const ty = py + Math.sin(a) * (len + (wide ? 22 : 17));
    const shape = grow(v > 0 ? leaf(len, w * (0.55 + 0.45 * (v / max)), { kind: 'serrate', bend: s * -len * 0.07, detail: wide && v / max > 0.3 }) : `<path class="st thin" d="M0 0H${f(len * 0.6)}"/><circle class="bud" cx="${f(len * 0.6)}" r="${wide ? 7 : 5}"/>`, i);
    const hh = `${String(i).padStart(2, '0')}:00`;
    const hit = `<path class="hit" d="M0 0H${f(len)}"/>`;
    body += v > 0
      ? `<g class="pinna${i === peak ? ' pk' : ''}" transform="translate(${f(px)} ${f(py)}) rotate(${f(angle)})" role="button" aria-label="${esc(`${hh} · ${commits(x, v)}`)}" data-d="hour:${i}">${hit}${shape}</g>`
      : place(px, py, angle, shape);
    labels += `<span class="bo-hr${i === peak ? ' pk' : ''}" style="${spot(W, H, tx, ty)}">${String(i).padStart(2, '0')}</span>`;
  }
  return plate(W, H, body, labels, `bo-frond ${wide ? '' : 'up'}`, 'role="group"');
}

/* ───── chrono: a flower that leans towards the sun or towards the moon ───── */
function leaning(x: Ctx, angle: number): string {
  const r = rand(x.b.person.id + 'chrono');
  const sun = `<g class="sunf" transform="translate(26 30)"><circle r="12"/>${Array.from({ length: 14 }, (_, i) => `<path transform="rotate(${f((i * 360) / 14)})" d="M15 0L${i % 2 ? 20 : 25} 0"/>`).join('')}</g>`;
  let stars = '';
  for (let i = 0; i < 16; i++) stars += `M${f(138 + r() * 60)} ${f(4 + r() * 60)}h.1`;
  const moon = `<path class="stars" d="${stars}"/><path class="moon" d="M172 16a15 15 0 1 0 16 23a12.4 12.4 0 0 1-16-23z"/>`;
  const c: Curve = [[100, 104], [86, 78], [114, 52], [100, 26]];
  const arm = stem(c, 6.4, 2.6) + place(95, 82, -158, leaf(34, 13, { kind: 'ovate' })) + place(102, 66, -26, leaf(30, 12, { kind: 'ovate' })) + place(103, 48, -146, leaf(24, 9, { kind: 'ovate' })) + place(100, 24, -90, bloom(22, 11, r, 'nb'));
  const ground = `<path class="soil" d="M-4 114C40 112 60 98 100 98S160 112 204 114V118H-4Z"/>`;
  return `<svg class="gauge bo-gauge" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">${sun}${moon}${ground}<g class="needle" data-angle="${angle}" style="--a:${angle}deg">${arm}</g><g transform="translate(100 104)">${seed(7, 9, 'sd big')}</g></svg>`;
}

/** What the flower keeps under the soil: drawn where a phone has room to spare. */
function rootsUnder(x: Ctx): string {
  const r = rand(x.b.person.id + 'under');
  return art('bo-under', 300, 190, roots(150, 4, 90, 54, 4, r, 9) + roots(146, 8, 140, 48, 3, r, 6) + roots(154, 8, 40, 48, 3, r, 6), 'xMidYMin meet');
}

/* ───── words: garden tags tied to twigs ───── */
function tag(x: Ctx, v: { word: string; count: number }, i: number, max: number): string {
  const r = rand(v.word);
  const twig = art('bo-twig', 200, 40, stem([[-4, 14 + r() * 8], [60, 6 + r() * 14], [140, 16 + r() * 10], [204, 12 + r() * 8]], 6, 6) + place(40 + r() * 40, 15, -38, leaf(24, 8, { detail: false })) + place(150 + r() * 20, 17, 32, leaf(20, 7, { detail: false })), 'none');
  return `<li style="--i:${i};--drop:${f(i % 2 ? 5 : 1.5)};--k:${f(v.count / max)}">${twig}<button type="button" class="tg" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}"><b class="${i ? '' : 'say'}" title="${esc(v.word)}">${esc(v.word)}</b><em>${x.n(v.count)}</em></button></li>`;
}

/* ───── biggest: a pod split open, a seed for every file ───── */
function pod(x: Ctx, files: number): string {
  const r = rand(x.b.person.id + 'pod'); const shown = Math.min(48, Math.max(1, files));
  const valve = (s: 1 | -1) => `<path class="husk" d="M300 46C${300 + s * 210} 120 ${300 + s * 268} 390 300 590C${300 + s * 90} 420 ${300 + s * 92} 210 300 46Z"/><path class="pith" d="M300 74C${300 + s * 168} 150 ${300 + s * 208} 380 300 548C${300 + s * 108} 400 ${300 + s * 110} 215 300 74Z"/><path class="vn" d="M300 46C${300 + s * 190} 140 ${300 + s * 236} 390 300 590"/>`;
  let seeds = '';
  const rows = Math.ceil(shown / 2);
  for (let i = 0; i < shown; i++) {
    const s = i % 2 ? 1 : -1; const t = (Math.floor(i / 2) + 0.5) / rows; const py = 130 + t * 390; const belly = Math.sin(Math.PI * Math.min(0.96, t * 0.9 + 0.06));
    const px = 300 + s * (38 + 98 * belly * (shown > 20 && i % 4 > 1 ? 0.62 : 1)) + (r() - 0.5) * 12; const size = shown <= 8 ? 1.7 : shown <= 20 ? 1.25 : 0.9;
    seeds += place(px, py, s * -32 + (r() - 0.5) * 24, grow(seed(13 * size, 19 * size), i / 3));
  }
  const stalk = stem([[300, 50], [296, 26], [320, 10], [350, 4]], 12, 6) + place(312, 24, -160, leaf(150, 40, { kind: 'lance' })) + place(322, 16, 24, leaf(120, 34, { kind: 'lance' }));
  return `<svg class="bo-pod" viewBox="30 -20 540 630" aria-hidden="true">${stalk}<g class="valve l">${valve(-1)}</g><g class="valve r">${valve(1)}</g>${seeds}</svg>`;
}

/* ───── repos: potted plants, each as tall as its commits ───── */
const POTTED: (Kind | 'fern')[] = ['ovate', 'fern', 'round', 'lance', 'oak'];
function potted(x: Ctx, repo: Stats['code.repos'][number], i: number, max: number): string {
  const r = rand(repo.name); const k = 0.28 + 0.72 * (repo.commits / max); const kind = POTTED[i % POTTED.length]!;
  const base = 230; const top = base - 200 * k; let body = '';
  if (kind === 'fern') for (const [ex, ey] of [[20, top + 40], [70, top], [122, top + 34]] as const) body += fern([[70, base], [70, base - 100 * k], [(70 + ex) / 2, ey], [ex, ey + 6]], 9, 30 + 12 * k, r);
  else body += sprig([[70, base], [56, base - 80 * k], [86, base - 140 * k], [70, top]], { leaves: Math.round(4 + 7 * k), len: kind === 'lance' ? 58 : kind === 'round' ? 32 : 46, w: kind === 'lance' ? 10 : kind === 'round' ? 20 : 19, kind, w0: 6, spread: 58, from: 0.12 }, r);
  if (i === 0) body += place(70, top, -90, grow(bloom(19, 8, r), 9));
  const pot = `<path class="pot" d="M34 ${base}H106L96 ${base + 62}Q95 ${base + 68} 89 ${base + 68}H51Q45 ${base + 68} 44 ${base + 62}Z"/><path class="rim" d="M28 ${base - 12}H112V${base + 4}H28Z"/><path class="shine" d="M45 ${base + 14}L52 ${base + 58}"/>`;
  return `<li style="--i:${i}"><button type="button" class="potb" data-d="repo:${esc(repo.name)}" aria-label="${esc(`${repo.name} · ${commits(x, repo.commits)}`)}">${art('bo-pot', 140, 300, body + pot, 'xMidYMax meet')}<b title="${esc(repo.name)}">${esc(repo.name)}</b><em>${x.n(repo.commits)}</em></button></li>`;
}

/* ───── net: a shared garden, the closest beside your plant and their roots twisted with yours ───── */
/** Two strands that wind round each other along a path under the soil; the more work in common, the tighter. */
function braid(from: [number, number], to: [number, number], depth: number, closeness: number, w: number): string {
  const c: Curve = [from, [from[0] + (to[0] - from[0]) * 0.08, depth], [to[0] - (to[0] - from[0]) * 0.08, depth], to];
  const turns = 2 + Math.round(closeness * 7); const amp = 2.5 + closeness * 6; let out = '';
  for (const s of [1, -1]) {
    let d = '';
    for (let i = 0; i <= 90; i++) {
      const t = i / 90; const [px, py] = at(c, t); const a = ((tangent(c, t) + 90) * Math.PI) / 180;
      const k = s * amp * Math.sin(t * turns * Math.PI);
      d += `${i ? 'L' : 'M'}${f(px + Math.cos(a) * k)} ${f(py + Math.sin(a) * k)}`;
    }
    out += `<path class="rt${s > 0 ? ' mine' : ''}" stroke-width="${f(w)}" d="${d}"/>`;
  }
  return out;
}
/** A person as a plant: taller and leafier the closer; the drawing stands on the origin. */
function neighbour(login: string, height: number, leaves: number, i: number): string {
  const r: Rand = rand(login); const kinds: Kind[] = ['ovate', 'lance', 'round', 'serrate', 'heart', 'oak']; const kind = kinds[Math.floor(r() * kinds.length)]!;
  const c: Curve = [[0, 0], [-height * 0.12, -height * 0.34], [height * 0.12, -height * 0.66], [0, -height]];
  return sprig(c, { leaves, len: height * (kind === 'lance' ? 0.38 : 0.3), w: height * (kind === 'lance' ? 0.07 : 0.12), kind, w0: 3 + height * 0.025, i0: i * 2, from: 0.22, detail: height > 110 }, r)
    + place(0, -height, -90, grow(bloom(height * 0.1, 6, r), i * 2 + leaves));
}
const personBtn = (x: Ctx, n: { login: string; count: number }, style: string, i: number): string =>
  `<button type="button" class="bo-who fi" style="${style};--i:${i}" data-d="person:${esc(n.login)}" aria-label="${esc(`${n.login} · ${x.t('u.interactions', { n: n.count })}`)}"><b title="${esc(n.login)}">${esc(n.login)}</b><em>${x.n(n.count)}</em></button>`;

function gardenWide(x: Ctx): string {
  const nodes = collaborators(x); const W = 1000; const H = 560; const G = 310;
  const step = Math.min(170, 800 / Math.max(1, nodes.length));
  const raw = nodes.map((n, i) => 92 + step * (i + 1) + 110 * (1 - n.closeness));
  const last = raw.at(-1) ?? 92; const me = 92 + Math.max(0, (W - 76 - last) / 2);
  const xs = raw.map((v) => v - 92 + me);
  let body = `<path class="soil" d="M-600 ${G}C-100 ${G - 10} 300 ${G + 9} 520 ${G}S900 ${G - 8} 1600 ${G + 3}V900H-600Z"/>`;
  let labels = '';
  nodes.forEach((n, i) => {
    // The deepest root still ends above the foot of the plate.
    const depth = G + 70 + ((i + 1) * 225) / Math.max(1, nodes.length);
    body += `<g class="braid" style="--i:${i}">${braid([me, G + 4], [xs[i]!, G + 4], depth, n.closeness, 1.8 + n.closeness * 2.8)}</g>`;
    body += `<g transform="translate(${f(xs[i]!)} ${G})" data-d="person:${esc(n.login)}" aria-hidden="true">${neighbour(n.login, 90 + 140 * n.closeness, Math.round(4 + 5 * n.closeness), i)}</g>`;
    labels += personBtn(x, n, spot(W, H, xs[i]!, G + 6), i);
  });
  body += `<g transform="translate(${f(me)} ${G})">${neighbour(x.b.person.id, 280, 11, 0)}</g>`;
  labels += `<span class="you" style="${spot(W, H, me, G + 6)}">${esc(x.t('s.net.me'))}</span>`;
  return plate(W, H, body, labels, 'bo-garden', `role="group" aria-label="${esc(x.t('s.net.alt'))}"`);
}
function gardenTall(x: Ctx): string {
  // Few people get taller rows and larger plants, so the garden still fills the screen.
  const nodes = collaborators(x); const W = 360; const row = [300, 300, 170, 120, 94][nodes.length] ?? 78; const top = 140; const big = Math.min(2.4, row / 78); const H = top + row * Math.max(1, nodes.length) + 6;
  const trunk = 30;
  let body = stem([[trunk, top - 8], [trunk - 9, top + (H - top) * 0.3], [trunk + 9, top + (H - top) * 0.6], [trunk, H - 14]], 9, 2, 'rt-main')
    + `<path class="soil" d="M0 ${top - 8}Q90 ${top - 20} 180 ${top - 8}T360 ${top - 8}V${top + 8}Q270 ${top + 20} 180 ${top + 8}T0 ${top + 8}Z"/>`
    + `<g transform="translate(${trunk + 8} ${top - 8})">${neighbour(x.b.person.id, 116, 9, 0)}</g>`;
  let labels = `<span class="you" style="${spot(W, H, 96, top - 44)}">${esc(x.t('s.net.me'))}</span>`;
  nodes.forEach((n, i) => {
    const y = top + row * i + row - 16; const px = 82 + 128 * (1 - n.closeness);
    body += `<g class="braid" style="--i:${i}">${braid([trunk, y - 30 * big], [px, y], y + 14, n.closeness, 1.4 + n.closeness * 2)}</g><path class="soil" d="M${f(px - 24)} ${y + 5}Q${f(px)} ${y - 9} ${f(px + 24)} ${y + 5}Z"/>`;
    body += `<g transform="translate(${f(px)} ${y})" data-d="person:${esc(n.login)}" aria-hidden="true">${neighbour(n.login, (40 + 22 * n.closeness) * big, Math.round(4 + 4 * n.closeness), i)}</g>`;
    labels += personBtn(x, n, spot(W, H, px + 14 + 16 * big, y - 22), i);
  });
  return plate(W, H, body, labels, 'bo-garden tall', `role="group" aria-label="${esc(x.t('s.net.alt'))}"`);
}

/* ───── reviews: two branches that reach in from opposite edges, a blossom for every few reviews ───── */
function reaching(x: Ctx, v: number, max: number, mine: boolean): string {
  const r = rand(x.b.person.id + (mine ? 'give' : 'take'));
  const c: Curve = [[-40, 120], [120, 40], [280, 170], [520, 70]];
  let body = sprig(c, { leaves: 11, len: 68, w: mine ? 24 : 15, kind: mine ? 'ovate' : 'lance', w0: 15, from: 0.1, spread: 56 }, r);
  body += sprig([at(c, 0.34), [220, 160], [300, 190], [360, 176]], { leaves: 4, len: 44, w: mine ? 17 : 11, kind: mine ? 'ovate' : 'lance', w0: 5 }, r);
  const flowers = v ? Math.max(1, Math.round((v / max) * 13)) : 0;
  const spots = [1, 0.62, 0.38, 0.82, 0.22, 0.72, 0.5, 0.92, 0.3, 0.56, 0.16, 0.78, 0.44];
  for (let i = 0; i < flowers; i++) {
    const [px, py] = at(c, spots[i]!); const off = i === 0 ? 0 : (i % 2 ? -1 : 1) * (12 + r() * 16);
    body += `<g transform="translate(${f(px)} ${f(py + off)})">${grow(bloom(i === 0 ? 30 : 19 + r() * 5, mine ? 8 : 5, r, mine ? 'bl' : 'bl two'), 8 + i)}</g>`;
  }
  // The second branch is the mirror of the first: it comes in from the other side.
  return art(`bo-reach ${mine ? 'give' : 'take'}`, 540, 230, mine ? body : `<g transform="translate(540 0) scale(-1 1)">${body}</g>`, mine ? 'xMinYMid meet' : 'xMaxYMid meet');
}

/* ───── pipelines: a tray of a hundred seeds, as many sprouted as runs passed ───── */
function tray(x: Ctx, pct: number, cols: number): string {
  const rows = 100 / cols; const s = 100; const r = rand(x.b.person.id + 'tray'); const ok = Math.round(pct);
  // Which seeds stayed closed is spread over the field, the same every time.
  const order = Array.from({ length: 100 }, (_, i) => ({ i, k: r() })).sort((a, b) => a.k - b.k).map((o) => o.i);
  const up = new Set(order.slice(0, ok));
  const W = cols * s + 50; const H = rows * s;
  let body = '';
  for (let row = 0; row < rows; row++) {
    const y = row * s + 84; const shift = row % 2 ? 50 : 0;
    body += `<path class="furrow" d="M-400 ${y}Q${f(W * 0.25)} ${y - 9} ${f(W * 0.5)} ${y}T${W + 400} ${y}"/>`;
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col; const px = col * s + 50 + shift; const py = y - 3 + Math.sin((col + row) * 1.7) * 3;
      if (up.has(i)) {
        const t = 36 + r() * 22; const lean = (r() - 0.5) * 20;
        body += `<g transform="translate(${px} ${f(py)})">${grow(`<path class="shoot" d="M0 0Q${f(lean)} ${f(-t / 2)} ${f(lean / 2)} ${f(-t)}"/>${place(lean / 2, -t, -160 + r() * 16, leaf(33, 13, { kind: 'round', detail: false }))}${place(lean / 2, -t, -24 + r() * 16, leaf(33, 13, { kind: 'round', detail: false }))}`, i % 20)}</g>`;
      } else body += `<g transform="translate(${px} ${f(py - 6)}) rotate(${f(70 + r() * 40)})">${seed(9, 14)}</g>`;
    }
  }
  return plate(W, H, body, '', `bo-tray ${cols > 10 ? 'long' : ''}`);
}

/* ───── print: the whole period as one tree, a twig per day and a leaf per commit ───── */
const TWIG_LEAVES = 14;
function yearTree(x: Ctx, wide: boolean): string {
  const months = monthly(x); const n = months.length; const r = rand(x.b.person.id + 'tree');
  const W = wide ? 1100 : 600; const H = wide ? 640 : 800; const mid = W / 2; const days = x.s['calendar.days'];
  const trunk: Curve = [[mid, H], [mid - 24, H * 0.66], [mid + 26, H * 0.4], [mid, H * 0.1]];
  let wood = stem(trunk, wide ? 44 : 36, 6) + `<path class="soil" d="M${mid - 190} ${H}Q${mid} ${H - 34} ${mid + 190} ${H}Z"/>`; let twigs = ''; let labels = '';
  months.forEach((m, i) => {
    const s = i % 2 ? 1 : -1; const lvl = Math.floor(i / 2); const t = 0.2 + (i / Math.max(1, n - 1)) * 0.7; const [px, py] = at(trunk, t);
    const reach = (wide ? 450 : 245) * (1 - lvl * 0.075) * (n === 1 ? 0.8 : 1); const rise = (wide ? 62 : 90) + lvl * 8;
    const end: [number, number] = [px + s * reach, py - rise];
    const c: Curve = [[px, py], [px + s * reach * 0.3, py - rise * 0.05], [px + s * reach * 0.62, py - rise * 1.15], end];
    wood += stem(c, 13 - lvl, 2);
    const [y, mm] = m.ym.split('-').map(Number) as [number, number]; const len = new Date(Date.UTC(y, mm, 0)).getUTCDate();
    for (let d = 1; d <= len; d++) {
      const key = `${m.ym}-${String(d).padStart(2, '0')}`; const v = days[key] ?? 0; if (v <= 0) continue;
      const u = 0.14 + (d / len) * 0.84; const [bx, by] = at(c, u); const way = d % 2 ? -1 : 1; const h = (wide ? 26 : 22) + r() * (wide ? 30 : 28);
      const ex = bx + (r() - 0.5) * 22 + s * 8; const ey = by + way * h;
      let leaves = '';
      for (let j = 0; j < Math.min(v, TWIG_LEAVES); j++) {
        const q = 0.3 + (0.7 * (j + 1)) / Math.min(v, TWIG_LEAVES); const lx = bx + (ex - bx) * q; const ly = by + (ey - by) * q; const side = j % 2 ? 1 : -1;
        leaves += place(lx, ly, way * 90 + side * (48 + r() * 30), `<path class="${j % 3 ? 'lf' : 'lf2'}" d="M0 0Q8 -6.5 ${wide ? 17 : 18} 0Q8 6.5 0 0Z"/>`);
      }
      twigs += `<g class="day" role="button" aria-label="${esc(`${dayLabel(x.locale, key)} · ${commits(x, v)}`)}" data-d="day:${key}">${grow(`<path class="tw" d="M${f(bx)} ${f(by)}Q${f((bx + ex) / 2 + 6)} ${f((by + ey) / 2)} ${f(ex)} ${f(ey)}"/>${leaves}`, i)}</g>`;
    }
    const sum = months[i]!.v;
    const at2 = spot(W, H, end[0] + s * 6, end[1] - 4);
    labels += sum > 0 ? `<button type="button" class="bo-tagm" style="${at2}" data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${commits(x, sum)}`)}">${month(x, m.ym)}</button>` : `<span class="bo-tagm" style="${at2}">${month(x, m.ym)}</span>`;
  });
  return plate(W, H, wood + twigs, labels, `bo-tree ${wide ? '' : 'tall'}`, `role="group" aria-label="${esc(x.t('bo.print.alt'))}"`);
}

/* ───── archetype: the emblem pressed on a great leaf of its own species ───── */
function greatLeaf(id: string): string {
  const r = rand(id);
  const blade = `<g transform="translate(96 440) rotate(-50)">${grow(leaf(520, 190, { kind: 'ovate', bend: -14 }), 0)}</g>`;
  const stalk = stem([[-10, 526], [34, 516], [62, 484], [98, 438]], 22, 12);
  const young = sprig([[40, 520], [120, 500], [250, 520], [330, 455]], { leaves: 5, len: 62, w: 19, kind: 'lance', w0: 7, i0: 4 }, r) + place(330, 455, -50, grow(bloom(26, 7, r), 10));
  return art('bo-great', 500, 540, stalk + blade + young);
}

const archetypeName = (x: Ctx): string => {
  const a = x.b.profile.archetype;
  if (!a) return '';
  const m = x.b.profile.modifier;
  return label(x, 'archetype.' + a.id, a.id) + (m ? ' ' + label(x, 'modifier.' + m, m) : '');
};

/* ───── share: a sheet of the herbarium with the specimen pressed on it ───── */
function second(x: Ctx): string {
  const r = rand(x.b.person.id + 'second');
  let body = fern([[40, 250], [120, 190], [240, 90], [400, 30]], 15, 70, r);
  for (let i = 0; i < 9; i++) body += `<g transform="translate(${f(250 + (i % 3) * 46 + r() * 14)} ${f(160 + Math.floor(i / 3) * 34 + r() * 8)}) rotate(${f(r() * 140 - 70)})">${grow(seed(9, 14), i)}</g>`;
  body += '<rect class="tape" x="-30" y="-9" width="60" height="18" transform="translate(120 188) rotate(52)"/>';
  return art('bo-second bo-specimen-b', 430, 270, body);
}
function specimen(x: Ctx): string {
  const r = rand(x.b.person.id + 'press');
  const c: Curve = [[190, 500], [130, 350], [250, 210], [180, 40]];
  let body = sprig(c, { leaves: 11, len: 112, w: 34, kind: 'ovate', w0: 9, from: 0.2, spread: 50, tip: false }, r);
  body += sprig([at(c, 0.26), [210, 350], [290, 340], [330, 270]], { leaves: 5, len: 68, w: 14, kind: 'lance', w0: 4 }, r);
  body += sprig([at(c, 0.46), [130, 260], [70, 260], [40, 170]], { leaves: 5, len: 66, w: 20, kind: 'ovate', w0: 4 }, r);
  body += place(40, 170, -110, grow(bloom(20, 7, r), 10));
  body += place(180, 40, -100, grow(bloom(34, 10, r), 8)) + place(330, 270, -50, grow(bloom(22, 8, r, 'bl two'), 9)) + roots(190, 498, 100, 34, 2, r, 5);
  for (const [px, py, a] of [[186, 96, -28], [176, 410, 22], [296, 316, 48]] as const) body += `<rect class="tape" x="-34" y="-9" width="68" height="18" transform="translate(${px} ${py}) rotate(${a})"/>`;
  return art('bo-specimen', 400, 540, body);
}

const screens: DesignModule['screens'] = {
  open: (x) => corner(x.b.person.id + 'o1', 'fern', 'bl') + corner(x.b.person.id + 'o2', 'lance', 'tr')
    + A(head(x, 'bo.open.k', x.t('bo.open.l1'), x.t('bo.open.l2')))
    + V(yearPlant(x))
    + B(`${card([[x.t('bo.open.by'), esc(x.name), 'wide'], [x.t('bo.open.period'), esc(x.b.period.label)], [x.t('bo.open.key'), esc(x.t('bo.open.keyV'))]])}<p class="foot bo-note fi" data-more style="--i:8">${esc(x.t('s.open.foot', { Tap: x.t(x.touch ? 'ui.tapCap' : 'ui.clickCap') }))}</p>`),

  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const half = (k: string) => x.t(g.until ? `s.growth.p${k}` : `s.growth.h${k}`);
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
      if (a === null || b === null) return '';
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const same = a === b || (!!a && !delta);
      const change = same ? x.t('jx.same') : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      return `<li class="fi" style="--i:${i + 3}"><button type="button" data-d="growth:${id}" aria-label="${esc(`${name} · ${half('1')}: ${x.d(a)}${unit} · ${half('2')}: ${x.d(b)}${unit} · ${change}`)}"><span class="name">${esc(name)}</span><span class="v1">${x.d(a)}${unit}</span><i aria-hidden="true">→</i><span class="v2">${x.d(b)}${unit}</span><span class="delta">${esc(change)}</span></button></li>`;
    };
    return A(head(x, 'bo.growth.k', x.t('bo.growth.l1'), x.t('bo.growth.l2')))
      + V(trunkCut(x, g))
      + B(`<p class="bo-key fi" style="--i:2"><span class="in"><i aria-hidden="true"></i>${esc(x.t('bo.growth.in'))}: ${esc(half('1'))}</span><span class="out"><i aria-hidden="true"></i>${esc(x.t('bo.growth.out'))}: ${esc(half('2'))}</span></p><ul class="bo-slips" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 0)}${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 1)}${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 2)}</ul>${g.until ? `<p class="bo-note fi" style="--i:8">${esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) }))}</p>` : ''}`);
  },

  commits: (x) => {
    const n = x.s['volume.commits'];
    return A(`<p class="bo-k fi"><span>${esc(x.t('bo.commits.k'))}</span></p><div class="bo-count" data-replay><b class="huge" data-count="${n}">${x.n(n)}</b><h4 class="say bo-h">${rv(esc(x.t(plural(n, 'bo.commits.unit'))), 0)}${rv(`<em>${esc(x.t(plural(n, 'bo.commits.say')))}</em>`, 1)}</h4></div>`)
      + V(`<div class="bo-row" data-rove>${stems(x)}</div>`)
      + B(`<p class="bo-notes fi" style="--i:8">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span></p>${more(x, 'commits', 9)}`);
  },

  lines: (x) => {
    const a = x.s['volume.additions']; const d = x.s['volume.deletions']; const net = x.s['volume.net'];
    return A(`${head(x, 'bo.lines.k', x.t('bo.lines.l1'), x.t('bo.lines.l2'))}<p class="bo-fig add fi" style="--i:2"><b class="huge" data-count="${a}" data-pre="+">+${x.n(a)}</b><span>${esc(x.t('s.lines.added'))}</span></p>`)
      + V(shootAndRoot(x))
      + B(`<p class="bo-fig del fi" style="--i:4"><b class="huge" data-count="${d}" data-pre="−">−${x.n(d)}</b><span>${esc(x.t('s.lines.deleted'))}</span></p><p class="bo-net fi" style="--i:5"><span>${esc(x.t('bo.lines.net'))}</span> <b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p>${more(x, 'lines', 7)}`);
  },

  calendar: (x) => {
    const days = x.s['calendar.days']; const max = Math.max(1, ...Object.values(days)); const bz = x.s['calendar.busiest'];
    return A(head(x, 'bo.calendar.k', x.t('bo.calendar.l1'), x.t('bo.calendar.l2')))
      + V(`<div class="bo-meadow" data-rove>${periodMonths(x.b).map((ym) => flowerHead(x, ym, max)).join('')}</div>`)
      + B(`<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('s.calendar.days', { n: x.s['volume.activeDays'] }))}</span>${bz ? `<span class="ringed">${esc(x.t('s.calendar.busiest'))} ${esc(dayLabel(x.locale, bz.date))} · ${esc(commits(x, bz.commits))}</span>` : ''}</p>`);
  },

  streak: (x) => {
    const n = x.s['streak.longest']; const { before } = streakDots(n);
    const range = x.s['streak.start'] && x.s['streak.end'] ? `${dayLabel(x.locale, x.s['streak.start'])} – ${dayLabel(x.locale, x.s['streak.end'])}` : '';
    return A(`<p class="bo-k fi"><span>${esc(x.t('bo.streak.k'))}</span></p><div class="bo-count"><b class="huge" data-count="${n}">${x.n(n)}</b><h4 class="say bo-h">${rv(`<em>${esc(x.t(n === 1 ? 's.streak.day1' : 's.streak.days'))}</em>`, 1)}</h4></div>`)
      + V(`<div class="bo-climb" data-rove>${before ? `<p class="bo-note before fi">${esc(x.t('s.streak.before', { n: before }))}</p>` : ''}${both(shoot(x, false), shoot(x, true))}</div>`)
      + B(`<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('bo.streak.one'))}</span>${range ? `<span>${esc(range)}</span>` : ''}</p>${more(x, 'streak', 9)}`);
  },

  clock: (x) => {
    const peak = x.s['rhythm.peakHour'];
    return A(head(x, 'bo.clock.k', x.t('bo.clock.l1'), x.t('bo.clock.l2', { h: `${peak}:00` })))
      + V(`<div class="bo-fronds" data-rove>${both(frond(x, false), frond(x, true))}</div>`)
      + B(`<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) }))}</span></p>`);
  },

  chrono: (x) => {
    const kind = chronoKind(x.s); const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4))); const pct = Math.round(((angle + 90) / 180) * 100);
    return A(head(x, 'bo.chrono.k', x.t('bo.chrono.l1'), x.t('bo.chrono.' + kind)))
      + V(`<div class="bo-lean">${leaning(x, angle)}${rootsUnder(x)}<p class="bo-ends" aria-hidden="true"><span>${esc(x.t('s.chrono.endLark'))}</span><span>${esc(x.t('s.chrono.endOwl'))}</span></p><p class="ro" data-ro="${pct}">${esc(pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct }))}</p></div>`)
      + B(`<div class="bo-hours fi" style="--i:6"><p><b>${esc(x.s['rhythm.earliest'] ?? '–')}</b><span>${esc(x.t('s.chrono.earliest'))}</span></p><p><b>${esc(x.s['rhythm.latest'] ?? '–')}</b><span>${esc(x.t('s.chrono.latest'))}</span></p></div>`);
  },

  words: (x) => {
    const w = x.s['text.words'].slice(0, 7); const max = Math.max(1, w[0]?.count ?? 1);
    return A(head(x, 'bo.words.k', x.t('bo.words.l1'), x.t('bo.words.l2')))
      + V(`<ul class="bo-tags" data-rove data-n="${w.length}">${w.map((v, i) => tag(x, v, i, max)).join('')}</ul>`)
      + B(`<p class="bo-note fi" style="--i:9">${esc(x.t('bo.words.note'))}</p>`);
  },

  languages: (x) => {
    const langs = x.s['code.languages'].slice(0, 5);
    const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
    const parts = [...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })), ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : [])];
    const kinds: (Kind | 'fern')[] = ['ovate', 'fern', 'lance', 'oak', 'round', 'serrate'];
    const press = (i: number): string => {
      const r = rand(parts[i]!.name); const kind = kinds[i % kinds.length]!; const c: Curve = [[40, 232], [70, 170], [130, 110], [206, 30]];
      const body = kind === 'fern' ? fern(c, 12, 62, r) : sprig(c, { leaves: kind === 'round' ? 8 : 7, len: kind === 'lance' ? 88 : kind === 'round' ? 46 : 70, w: kind === 'lance' ? 13 : kind === 'round' ? 29 : 27, kind, w0: 6, from: 0.14 }, r);
      return art('bo-leafp', 250, 250, body).replace('viewBox="0 0 250 250"', 'viewBox="22 14 214 226"');
    };
    const specimens = parts.map((p, i) => {
      const open = dd(x, p.key); const tagName = open ? 'button' : 'div';
      return `<${tagName}${open ? ` type="button"${open}` : ''} class="spec s${i}" style="--i:${i};--g:${f(Math.max(p.pct, 7))}">${press(i)}<span class="lab"><b title="${esc(p.name)}">${esc(p.name)}</b><em>${x.d(p.pct)}&#160;%</em></span></${tagName}>`;
    });
    return A(head(x, 'bo.languages.k', x.t('bo.languages.l1'), parts[0]!.name))
      + V(`<div class="bo-press" data-rove data-n="${parts.length}">${specimens.join('')}</div>`)
      + B(x.s['code.languagesEstimated'] ? `<p class="bo-note fi" style="--i:8">${esc(x.t('s.languages.estimated'))}</p>` : '');
  },

  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const open = dd(x, 'commit:biggest'); const tagName = open ? 'button' : 'div';
    return A(head(x, 'bo.biggest.k', x.t('bo.biggest.l1'), x.t('bo.biggest.l2')))
      + V(`<div class="bo-fruit"><${tagName}${open ? ` type="button" aria-label="${esc(`${g.message} · +${x.n(g.additions)} −${x.n(g.deletions)}`)}"` : ''}${open} class="podb">${pod(x, g.files)}</${tagName}><p class="bo-halves fi" style="--i:4"><span><b class="huge">+${x.n(g.additions)}</b>${esc(x.t('s.lines.added'))}</span><span><b class="huge">−${x.n(g.deletions)}</b>${esc(x.t('s.lines.deleted'))}</span></p></div>`)
      + B(card([[x.t('bo.biggest.msg'), `<span class="clip" title="${esc(g.message)}">${esc(g.message)}</span>`, 'wide'], [x.t('bo.biggest.repo'), `<span class="clip" title="${esc(g.repo)}">${esc(g.repo)}</span>`], [x.t('bo.biggest.date'), esc(dayLabel(x.locale, g.date))], [x.t('bo.biggest.files'), x.n(g.files)], [x.t('bo.biggest.seeds'), esc(g.files > 48 ? x.t('bo.biggest.some', { n: 48 }) : x.t('bo.biggest.each'))]]));
  },

  repos: (x) => {
    const list = x.s['code.repos'].slice(0, 5); const max = Math.max(1, ...list.map((v) => v.commits));
    return A(head(x, 'bo.repos.k', x.t('bo.repos.l1'), x.t('bo.repos.l2')))
      + V(`<ol class="bo-shelf" data-rove data-n="${list.length}">${list.map((v, i) => potted(x, v, i, max)).join('')}</ol>`)
      + B(`<p class="bo-note fi" style="--i:9">${esc(x.t('bo.repos.note'))}</p>`);
  },

  net: (x) => A(head(x, 'bo.net.k', x.t('bo.net.l1'), x.t('bo.net.l2')))
    + V(`<div class="bo-gardens" data-rove>${both(gardenTall(x), gardenWide(x))}</div>`)
    + B(`<p class="bo-note fi" style="--i:9">${esc(x.t('bo.net.note'))}</p>`),

  reviews: (x) => {
    const g = x.s['collab.reviewsGiven'] ?? 0; const r = x.s['collab.reviewsReceived'] ?? 0;
    const kind = !g && !r ? 'none' : g > r ? 'more' : g < r ? 'less' : 'even';
    const open = dd(x, 'reviews'); const tagName = open ? 'button' : 'div'; const attrs = open ? ` type="button"${open}` : '';
    const cell = (v: number, key: string, cls: string) => `<${tagName}${attrs} class="side ${cls}"><b class="huge" data-count="${v}">${x.n(v)}</b><span>${esc(x.t(key))}</span></${tagName}>`;
    const max = Math.max(1, g, r);
    return A(head(x, 'bo.reviews.k', x.t(`bo.reviews.${kind}1`), x.t(`bo.reviews.${kind}2`)))
      + V(`<div class="bo-cross" data-rove><div class="arm give">${reaching(x, g, max, true)}${cell(g, 's.reviews.given', 'give')}</div><div class="arm take">${cell(r, 's.reviews.received', 'take')}${reaching(x, r, max, false)}</div></div>`)
      + B(x.s['collab.avgFirstReviewHours'] !== null ? `<p class="bo-notes fi" style="--i:8"><span>${esc(x.t('s.reviews.first'))} ${esc(x.t('u.hours', { v: x.d(x.s['collab.avgFirstReviewHours'] as number) }))}</span></p>` : '');
  },

  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number; const total = x.s['delivery.pipelines'] as number; const fixed = x.s['delivery.fixed'];
    const text = esc(x.t('s.pipes.total', { n: total })); const bounded = Math.max(0, Math.min(100, pct));
    const open = dd(x, 'pipes'); const tagName = open ? 'button' : 'div';
    return A(`<p class="bo-k fi"><span>${esc(x.t('bo.pipes.k'))}</span></p><div class="bo-count"><b class="huge" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</b><h4 class="say bo-h">${rv(`<em>${esc(x.t('bo.pipes.say'))}</em>`, 1)}</h4></div>`)
      + V(`<${tagName}${open ? ` type="button" aria-label="${text}"${open}` : ''} class="bo-bed">${both(tray(x, bounded, 10), tray(x, bounded, 20))}</${tagName}>`)
      + B(`<p class="bo-notes fi" style="--i:8"><span>${text}</span>${fixed ? `<span>${esc(x.t('s.pipes.fixed', { n: fixed }))}</span>` : ''}</p>${more(x, 'pipes', 9)}`);
  },

  print: (x) => {
    const n = x.s['volume.commits']; const capped = Object.values(x.s['calendar.days']).some((v) => v > TWIG_LEAVES);
    return A(head(x, 'bo.print.k', x.t('bo.print.l1'), x.t(plural(n, 'bo.print.l2'), { n })))
      + V(`<div class="bo-crown" data-rove>${both(yearTree(x, false), yearTree(x, true))}</div>`)
      + B(`<p class="bo-note fi" style="--i:7">${esc(x.t('bo.print.note'))}${capped ? ` ${esc(x.t('bo.print.cap', { n: TWIG_LEAVES }))}` : ''}</p>`);
  },

  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x); const n = cells.length;
    const size = n <= 9 ? 's' : n <= 20 ? 'm' : n <= 30 ? 'l' : 'xl';
    return A(head(x, 'bo.badges.k', x.t('bo.badges.l1'), x.t(earned ? plural(earned, 'bo.badges.l2') : 'bo.badges.l2_zero', { n: earned })))
      + V(`<div class="bo-seeds" data-rove data-size="${size}">${cells.join('')}</div>`)
      + B(`<p class="bo-note fi" style="--i:9">${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`);
  },

  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id); const mod = x.b.profile.modifier;
    const sample = (v: number) => { let out = ''; for (let i = 0; i < 10; i++) out += `<g transform="translate(${i * 24 + 3} 20) rotate(${i % 2 ? 22 : -22})"><path class="${i < Math.round(v / 10) ? 'full' : 'off'}" d="M0 0C5 -12 18 -11 27 0C18 11 5 12 0 0Z"/></g>`; return `<svg viewBox="0 0 248 40" aria-hidden="true"><path class="rib" d="M0 20H244"/>${out}</svg>`; };
    return A(`<p class="bo-k fi"><span>${esc(x.t('bo.archetype.k'))}</span></p><p class="bo-you fi" style="--i:1">${esc(x.t('bo.archetype.you'))}</p><h4 class="say bo-h name">${rv(esc(name), 1)}</h4>${mod ? `<p class="bo-var">${rv(`var. <em>${esc(label(x, 'modifier.' + mod, mod))}</em>`, 2)}</p>` : ''}`)
      + V(`<div class="bo-species">${greatLeaf(a.id)}<button type="button" class="fig" aria-label="${esc(name)}">${figureSvg(a.id, a.emblem)}</button></div>`)
      + B(`<div class="bo-traits" data-rove>${traits(x.s).map(([id, v], i) => `<button type="button" class="sample fi" style="--i:${i + 3}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b>${sample(v)}</button>`).join('')}</div>`);
  },

  share: (x) => {
    const name = archetypeName(x);
    return `<canvas class="conf" aria-hidden="true"></canvas>`
      + corner(x.b.person.id + 's1', 'round', 'bl') + corner(x.b.person.id + 's2', 'fern', 'tr')
      + A(head(x, 'bo.share.k', x.t('bo.share.l1'), x.t('bo.share.l2')))
      + V(`<div class="bo-sheet">${specimen(x)}<div class="bo-aside">${second(x)}${card([[x.t('bo.share.project'), `Wrapped ${esc(x.b.period.label)}`, 'wide'], [x.t('bo.share.by'), esc(x.name), 'wide'], [x.t('s.share.commits'), x.n(x.s['volume.commits']), 'num'], [x.t('s.share.days'), x.n(x.s['volume.activeDays']), 'num'], ...(name ? [[x.t('s.share.arch'), esc(name), 'wide kind'] as [string, string, string]] : [])])}</div></div>`);
  },
};
export default screens;
