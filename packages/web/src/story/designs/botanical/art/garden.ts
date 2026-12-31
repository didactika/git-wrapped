/** Drawings for this act. The garden: neighbours, pollen and seed tray. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { collaborators } from '../../../screens/parts';
import { art, at, bloom, f, grow, leaf, place, rand, seed, sprig, stem, tangent } from './flora';
import type { Curve, Kind, Rand } from './flora.types';
import { spot, plate } from './common';

/* ───── net: a shared garden, the closest beside your plant and their roots twisted with yours ───── */
/** Two strands that wind round each other along a path under the soil; the more work in common, the tighter. */
function braid(from: [number, number], to: [number, number], depth: number, closeness: number, w: number): string {
  const c: Curve = [from, [from[0] + (to[0] - from[0]) * 0.08, depth], [to[0] - (to[0] - from[0]) * 0.08, depth], to];
  const turns = 2 + Math.round(closeness * 7);
  const amp = 2.5 + closeness * 6;
  let out = '';
  for (const s of [1, -1]) {
    let d = '';
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      const [px, py] = at(c, t);
      const a = ((tangent(c, t) + 90) * Math.PI) / 180;
      const k = s * amp * Math.sin(t * turns * Math.PI);
      d += `${i ? 'L' : 'M'}${f(px + Math.cos(a) * k)} ${f(py + Math.sin(a) * k)}`;
    }
    out += `<path class="rt${s > 0 ? ' mine' : ''}" stroke-width="${f(w)}" d="${d}"/>`;
  }
  return out;
}

/** A person as a plant: taller and leafier the closer; the drawing stands on the origin. */
function neighbour(login: string, height: number, leaves: number, i: number): string {
  const r: Rand = rand(login);
  const kinds: Kind[] = ['ovate', 'lance', 'round', 'serrate', 'heart', 'oak'];
  const kind = kinds[Math.floor(r() * kinds.length)]!;
  const c: Curve = [
    [0, 0],
    [-height * 0.12, -height * 0.34],
    [height * 0.12, -height * 0.66],
    [0, -height],
  ];
  return (
    sprig(
      c,
      {
        leaves,
        len: height * (kind === 'lance' ? 0.38 : 0.3),
        w: height * (kind === 'lance' ? 0.07 : 0.12),
        kind,
        w0: 3 + height * 0.025,
        i0: i * 2,
        from: 0.22,
        detail: height > 110,
      },
      r,
    ) + place(0, -height, -90, grow(bloom(height * 0.1, 6, r), i * 2 + leaves))
  );
}

const personBtn = (x: Ctx, n: { login: string; count: number }, style: string, i: number): string =>
  `<button type="button" class="bo-who fi" style="${style};--i:${i}" data-d="person:${esc(n.login)}" aria-label="${esc(`${n.login} · ${x.t('u.interactions', { n: n.count })}`)}"><b title="${esc(n.login)}">${esc(n.login)}</b><em>${x.n(n.count)}</em></button>`;

export function gardenWide(x: Ctx): string {
  const nodes = collaborators(x);
  const W = 1000;
  const H = 560;
  const G = 310;
  const step = Math.min(170, 800 / Math.max(1, nodes.length));
  const raw = nodes.map((n, i) => 92 + step * (i + 1) + 110 * (1 - n.closeness));
  const last = raw.at(-1) ?? 92;
  const me = 92 + Math.max(0, (W - 76 - last) / 2);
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

export function gardenTall(x: Ctx): string {
  // Few people get taller rows and larger plants, so the garden still fills the screen.
  const nodes = collaborators(x);
  const W = 360;
  const row = [300, 300, 170, 120, 94][nodes.length] ?? 78;
  const top = 140;
  const big = Math.min(2.4, row / 78);
  const H = top + row * Math.max(1, nodes.length) + 6;
  const trunk = 30;
  let body =
    stem(
      [
        [trunk, top - 8],
        [trunk - 9, top + (H - top) * 0.3],
        [trunk + 9, top + (H - top) * 0.6],
        [trunk, H - 14],
      ],
      9,
      2,
      'rt-main',
    ) +
    `<path class="soil" d="M0 ${top - 8}Q90 ${top - 20} 180 ${top - 8}T360 ${top - 8}V${top + 8}Q270 ${top + 20} 180 ${top + 8}T0 ${top + 8}Z"/>` +
    `<g transform="translate(${trunk + 8} ${top - 8})">${neighbour(x.b.person.id, 116, 9, 0)}</g>`;
  let labels = `<span class="you" style="${spot(W, H, 96, top - 44)}">${esc(x.t('s.net.me'))}</span>`;
  nodes.forEach((n, i) => {
    const y = top + row * i + row - 16;
    const px = 82 + 128 * (1 - n.closeness);
    body += `<g class="braid" style="--i:${i}">${braid([trunk, y - 30 * big], [px, y], y + 14, n.closeness, 1.4 + n.closeness * 2)}</g><path class="soil" d="M${f(px - 24)} ${y + 5}Q${f(px)} ${y - 9} ${f(px + 24)} ${y + 5}Z"/>`;
    body += `<g transform="translate(${f(px)} ${y})" data-d="person:${esc(n.login)}" aria-hidden="true">${neighbour(n.login, (40 + 22 * n.closeness) * big, Math.round(4 + 4 * n.closeness), i)}</g>`;
    labels += personBtn(x, n, spot(W, H, px + 14 + 16 * big, y - 22), i);
  });
  return plate(W, H, body, labels, 'bo-garden tall', `role="group" aria-label="${esc(x.t('s.net.alt'))}"`);
}

/* ───── reviews: two branches that reach in from opposite edges, a blossom for every few reviews ───── */
export function reaching(x: Ctx, v: number, max: number, mine: boolean): string {
  const r = rand(x.b.person.id + (mine ? 'give' : 'take'));
  const c: Curve = [
    [-40, 120],
    [120, 40],
    [280, 170],
    [520, 70],
  ];
  let body = sprig(
    c,
    { leaves: 11, len: 68, w: mine ? 24 : 15, kind: mine ? 'ovate' : 'lance', w0: 15, from: 0.1, spread: 56 },
    r,
  );
  body += sprig(
    [at(c, 0.34), [220, 160], [300, 190], [360, 176]],
    { leaves: 4, len: 44, w: mine ? 17 : 11, kind: mine ? 'ovate' : 'lance', w0: 5 },
    r,
  );
  const flowers = v ? Math.max(1, Math.round((v / max) * 13)) : 0;
  const spots = [1, 0.62, 0.38, 0.82, 0.22, 0.72, 0.5, 0.92, 0.3, 0.56, 0.16, 0.78, 0.44];
  for (let i = 0; i < flowers; i++) {
    const [px, py] = at(c, spots[i]!);
    const off = i === 0 ? 0 : (i % 2 ? -1 : 1) * (12 + r() * 16);
    body += `<g transform="translate(${f(px)} ${f(py + off)})">${grow(bloom(i === 0 ? 30 : 19 + r() * 5, mine ? 8 : 5, r, mine ? 'bl' : 'bl two'), 8 + i)}</g>`;
  }
  // The second branch is the mirror of the first: it comes in from the other side.
  return art(
    `bo-reach ${mine ? 'give' : 'take'}`,
    540,
    230,
    mine ? body : `<g transform="translate(540 0) scale(-1 1)">${body}</g>`,
    mine ? 'xMinYMid meet' : 'xMaxYMid meet',
  );
}

/* ───── pipelines: a tray of a hundred seeds, as many sprouted as runs passed ───── */
export function tray(x: Ctx, pct: number, cols: number): string {
  const rows = 100 / cols;
  const s = 100;
  const r = rand(x.b.person.id + 'tray');
  const ok = Math.round(pct);
  // Which seeds stayed closed is spread over the field, the same every time.
  const order = Array.from({ length: 100 }, (_, i) => ({ i, k: r() }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.i);
  const up = new Set(order.slice(0, ok));
  const W = cols * s + 50;
  const H = rows * s;
  let body = '';
  for (let row = 0; row < rows; row++) {
    const y = row * s + 84;
    const shift = row % 2 ? 50 : 0;
    body += `<path class="furrow" d="M-400 ${y}Q${f(W * 0.25)} ${y - 9} ${f(W * 0.5)} ${y}T${W + 400} ${y}"/>`;
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const px = col * s + 50 + shift;
      const py = y - 3 + Math.sin((col + row) * 1.7) * 3;
      if (up.has(i)) {
        const t = 36 + r() * 22;
        const lean = (r() - 0.5) * 20;
        body += `<g transform="translate(${px} ${f(py)})">${grow(`<path class="shoot" d="M0 0Q${f(lean)} ${f(-t / 2)} ${f(lean / 2)} ${f(-t)}"/>${place(lean / 2, -t, -160 + r() * 16, leaf(33, 13, { kind: 'round', detail: false }))}` + `${place(lean / 2, -t, -24 + r() * 16, leaf(33, 13, { kind: 'round', detail: false }))}`, i % 20)}</g>`;
      } else body += `<g transform="translate(${px} ${f(py - 6)}) rotate(${f(70 + r() * 40)})">${seed(9, 14)}</g>`;
    }
  }
  return plate(W, H, body, '', `bo-tray ${cols > 10 ? 'long' : ''}`);
}
