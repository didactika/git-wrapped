/** Drawings for this act. In flower: meadow, climber, frond and leaning flower. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { addDays, dayLabel, monthName, streakDots } from '../../../screens/parts';
import { art, at, bloom, f, grow, leaf, place, rand, roots, seed, stem, tangent } from './flora';
import type { Curve } from './flora.types';
import { commits, month, spot, plate } from './common';

/* ───── calendar: a flower head per month, a floret per day ───── */
export function flowerHead(x: Ctx, ym: string, max: number): string {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const bz = x.s['calendar.busiest'];
  let body = '<circle class="disc" r="46"/>';
  let sum = 0;
  for (let k = 1; k <= len; k++) {
    const key = `${ym}-${String(k).padStart(2, '0')}`;
    const c = x.s['calendar.days'][key] ?? 0;
    sum += c;
    const a = k * 137.508;
    const d = 7.7 * Math.sqrt(k - 0.4);
    const px = Math.cos((a * Math.PI) / 180) * d;
    const py = Math.sin((a * Math.PI) / 180) * d;
    if (c > 0) {
      const l = Math.min(4, Math.ceil((c / max) * 4));
      const s = 4.6 + l * 1.15;
      body +=
        `<g class="petal l${l}${bz?.date === key ? ' busy' : ''}" transform="translate(${f(px)} ${f(py)}) rotate(${f(a % 360)})" role="button" aria-label="${esc(`${dayLabel(x.locale, key)} · ${commits(x, c)}`)}" data-d="day:${key}">` +
        `<path d="M${f(-s)} 0C${f(-s * 0.6)} ${f(-s * 0.85)} ${f(s * 0.7)} ${f(-s * 0.7)} ${f(s * 1.15)} 0C${f(s * 0.7)} ${f(s * 0.7)} ${f(-s * 0.6)} ${f(s * 0.85)} ${f(-s)} 0Z"/></g>`;
    } else body += `<circle class="nil" cx="${f(px)}" cy="${f(py)}" r="1.9"/>`;
  }
  const name = month(x, ym);
  const svg = `<svg viewBox="-52 -52 104 104" role="group"><g class="head">${body}</g></svg>`;
  const foot =
    sum > 0
      ? `<button type="button" class="mn" data-d="month:${ym}" aria-label="${esc(`${monthName(x.locale, ym)} · ${commits(x, sum)}`)}">${name}</button>`
      : `<span class="mn">${name}</span>`;
  return `<div class="bo-head">${svg}${foot}</div>`;
}

/* ───── streak: a shoot that crosses the screen, a leaf for every day in a row ───── */
export function shoot(x: Ctx, wide: boolean): string {
  const n = x.s['streak.longest'];
  const { first } = streakDots(n);
  const st0 = x.s['streak.start'];
  const count = Math.max(1, n - first + 1);
  const W = wide ? 1100 : 360;
  const H = 520;
  const r = rand(x.b.person.id + 'shoot');
  const parts: Curve[] = wide
    ? [
        [
          [-30, 510],
          [190, 500],
          [230, 130],
          [440, 150],
        ],
        [
          [440, 150],
          [650, 170],
          [640, 420],
          [840, 340],
        ],
        [
          [840, 340],
          [1000, 280],
          [940, 80],
          [1070, 50],
        ],
      ]
    : [
        [
          [40, 488],
          [330, 456],
          [340, 370],
          [200, 330],
        ],
        [
          [200, 330],
          [40, 285],
          [30, 200],
          [160, 170],
        ],
        [
          [160, 170],
          [300, 138],
          [300, 70],
          [240, 24],
        ],
      ];
  const on = (t: number): [Curve, number] => {
    const k = Math.min(parts.length - 1, Math.floor(t * parts.length));
    return [parts[k]!, t * parts.length - k];
  };
  let body = parts
    .map((c, k) => stem(c, (wide ? 17 : 11) - k * (wide ? 4 : 2.6), (wide ? 13 : 8.4) - k * (wide ? 4 : 2.6)))
    .join('');
  // Tendrils curl off the shoot where the leaves leave room.
  for (const t of [0.2, 0.52, 0.8]) {
    const [c, u] = on(t);
    const [px, py] = at(c, u);
    const a = tangent(c, u);
    body += place(px, py, a + 100, '<path class="curl" d="M0 0C22 -4 38 6 36 20S18 32 16 22S24 14 28 19"/>');
  }
  let labels = '';
  for (let k = 0; k < count; k++) {
    const i = first + k;
    const [c, u] = on(0.03 + (0.94 * (k + 0.5)) / count);
    const [px, py] = at(c, u);
    const side = k % 2 ? 1 : -1;
    const day = st0 ? addDays(st0, i - 1) : '';
    const v = day ? (x.s['calendar.days'][day] ?? 0) : 0;
    const angle = tangent(c, u) + side * (64 + r() * 22);
    const len = (wide ? 58 : 34) + (wide ? 36 : 20) * Math.min(1, v / 8) + r() * 6;
    const blade =
      `<path class="hit" d="M0 0H${f(len)}"/>` +
      grow(leaf(len, len * 0.33, { kind: 'heart', bend: side * -len * 0.1, detail: wide && count < 30 }), k / 2);
    const g = `translate(${f(px)} ${f(py)}) rotate(${f(angle)})`;
    body +=
      v > 0
        ? `<g class="day${i === n ? ' hot' : ''}" transform="${g}" role="button" aria-label="${esc(`${dayLabel(x.locale, day)} · ${commits(x, v)}`)}" data-d="day:${day}">${blade}</g>`
        : `<g class="day${i === n ? ' hot' : ''}" transform="${g}">${blade}</g>`;
    if (k === 0 || i === n || (i % 7 === 0 && n - i > 3 && k > 3)) {
      const a = (angle * Math.PI) / 180;
      const far = len + (wide ? 24 : 16);
      labels += `<span class="bo-hr${i === n ? ' pk' : ''}" style="${spot(W, H, Math.max(12, Math.min(W - 12, px + Math.cos(a) * far)), Math.max(10, Math.min(H - 10, py + Math.sin(a) * far)))}">${x.n(i)}</span>`;
    }
  }
  const [ex, ey] = at(parts[parts.length - 1]!, 1);
  body += place(ex, ey, -60, grow(bloom(wide ? 30 : 20, 8, r), count / 2));
  return plate(W, H, body, labels, `bo-shoot ${wide ? '' : 'tall'}`, 'role="group"');
}

/* ───── clock: a frond of twenty-four leaflets, one for each hour ───── */
export function frond(x: Ctx, wide: boolean): string {
  const h = x.s['rhythm.hours'];
  const max = Math.max(1, ...h);
  const peak = x.s['rhythm.peakHour'];
  const W = wide ? 1000 : 360;
  const H = wide ? 520 : 540;
  const c: Curve = wide
    ? [
        [6, 300],
        [300, 215],
        [660, 235],
        [992, 290],
      ]
    : [
        [205, 538],
        [150, 390],
        [215, 190],
        [172, 6],
      ];
  let body = stem(c, wide ? 13 : 10, 2);
  let labels = '';
  for (let i = 0; i < 24; i++) {
    const v = h[i] ?? 0;
    const t = 0.045 + (i / 23) * 0.9;
    const [px, py] = at(c, t);
    const s = i % 2 ? 1 : -1;
    const angle = tangent(c, t) + s * (wide ? 74 : 72);
    const len = wide ? 40 + 168 * (v / max) : 24 + 104 * (v / max);
    const w = wide ? 25 : 15;
    const a = (angle * Math.PI) / 180;
    const tx = px + Math.cos(a) * (len + (wide ? 22 : 17));
    const ty = py + Math.sin(a) * (len + (wide ? 22 : 17));
    const shape = grow(
      v > 0
        ? leaf(len, w * (0.55 + 0.45 * (v / max)), {
            kind: 'serrate',
            bend: s * -len * 0.07,
            detail: wide && v / max > 0.3,
          })
        : `<path class="st thin" d="M0 0H${f(len * 0.6)}"/><circle class="bud" cx="${f(len * 0.6)}" r="${wide ? 7 : 5}"/>`,
      i,
    );
    const hh = `${String(i).padStart(2, '0')}:00`;
    const hit = `<path class="hit" d="M0 0H${f(len)}"/>`;
    body +=
      v > 0
        ? `<g class="pinna${i === peak ? ' pk' : ''}" transform="translate(${f(px)} ${f(py)}) rotate(${f(angle)})" role="button" aria-label="${esc(`${hh} · ${commits(x, v)}`)}" data-d="hour:${i}">${hit}${shape}</g>`
        : place(px, py, angle, shape);
    labels += `<span class="bo-hr${i === peak ? ' pk' : ''}" style="${spot(W, H, tx, ty)}">${String(i).padStart(2, '0')}</span>`;
  }
  return plate(W, H, body, labels, `bo-frond ${wide ? '' : 'up'}`, 'role="group"');
}

/* ───── chrono: a flower that leans towards the sun or towards the moon ───── */
export function leaning(x: Ctx, angle: number): string {
  const r = rand(x.b.person.id + 'chrono');
  const sun = `<g class="sunf" transform="translate(26 30)"><circle r="12"/>${Array.from({ length: 14 }, (_, i) => `<path transform="rotate(${f((i * 360) / 14)})" d="M15 0L${i % 2 ? 20 : 25} 0"/>`).join('')}</g>`;
  let stars = '';
  for (let i = 0; i < 16; i++) stars += `M${f(138 + r() * 60)} ${f(4 + r() * 60)}h.1`;
  const moon = `<path class="stars" d="${stars}"/><path class="moon" d="M172 16a15 15 0 1 0 16 23a12.4 12.4 0 0 1-16-23z"/>`;
  const c: Curve = [
    [100, 104],
    [86, 78],
    [114, 52],
    [100, 26],
  ];
  const arm =
    stem(c, 6.4, 2.6) +
    place(95, 82, -158, leaf(34, 13, { kind: 'ovate' })) +
    place(102, 66, -26, leaf(30, 12, { kind: 'ovate' })) +
    place(103, 48, -146, leaf(24, 9, { kind: 'ovate' })) +
    place(100, 24, -90, bloom(22, 11, r, 'nb'));
  const ground = `<path class="soil" d="M-4 114C40 112 60 98 100 98S160 112 204 114V118H-4Z"/>`;
  return `<svg class="gauge bo-gauge" data-drag viewBox="0 0 200 118" role="img" aria-label="${esc(x.t('s.chrono.alt'))}">${sun}${moon}${ground}<g class="needle" data-angle="${angle}" style="--a:${angle}deg">${arm}</g><g transform="translate(100 104)">${seed(7, 9, 'sd big')}</g></svg>`;
}

/** What the flower keeps under the soil: drawn where a phone has room to spare. */
export function rootsUnder(x: Ctx): string {
  const r = rand(x.b.person.id + 'under');
  return art(
    'bo-under',
    300,
    190,
    roots(150, 4, 90, 54, 4, r, 9) + roots(146, 8, 140, 48, 3, r, 6) + roots(154, 8, 40, 48, 3, r, 6),
    'xMidYMin meet',
  );
}
