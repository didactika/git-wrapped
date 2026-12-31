/** Drawings for this act. Departure: cover, network map, departures and branches. */
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { pct, note, pl } from './common';

/** A star of lines behind the opening: decoration, the same for everybody. */
const COVER = [
  ['c2', 'M-6 22H24L50 48V70L68 88H106'],
  ['c3', 'M12 -6V30L36 54H62L84 32V-6'],
  ['c6', 'M-6 74H20L44 50H70L106 14'],
  ['c4', 'M30 106V84L52 62H106'],
  ['c5', 'M-6 46H14L32 64V106'],
] as const;

const coverStops = [
  [24, 22],
  [50, 58],
  [12, 18],
  [36, 54],
  [84, 32],
  [20, 74],
  [70, 50],
  [52, 62],
  [30, 90],
  [14, 46],
  [32, 70],
  [68, 88],
  [86, 34],
  [84, 62],
] as const;

export function coverMap(): string {
  return (
    `<svg class="tr-cover" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${COVER.map(([c, d], i) => `<path class="ln ${c} tr-fade" style="--i:${i}" d="${d}"/>`).join('')}` +
    `${coverStops.map(([cx, cy], i) => `<circle class="st tr-dot" style="--i:${i}" cx="${cx}" cy="${cy}" r="1.5"/>`).join('')}</svg>`
  );
}

/** A name too long for two rows of a phone keeps its two ends there, which tell it apart; a wide stage has room for all of it. */
const ends = (name: string): string =>
  name.length > 22
    ? `<span class="whole">${esc(name)}</span><span class="cut">${esc(`${name.slice(0, 9)}…${name.slice(-9)}`)}</span>`
    : esc(name);

/** The repositories as lines from one interchange: past the boundary, the length of each is its commits. */
export function repoMap(x: Ctx): string {
  const r = x.s['code.repos'].slice(0, 5);
  const max = Math.max(1, ...r.map((v) => v.commits));
  const step =
    [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => max / s <= 12) ?? Math.ceil(max / 12);
  const zone = 34;
  // Two drawings of the same network: upright, and wider with longer lines for a landscape stage.
  const draw = (cls: string, W: number, row: number) => {
    const H = r.length * row + 4;
    const mid = H / 2;
    const run = W - zone - 9;
    let art = '';
    r.forEach((v, i) => {
      const y = row - 5 + i * row;
      const y0 = mid + (i - (r.length - 1) / 2) * 3.6;
      const dy = Math.abs(y - y0);
      const end = zone + 3 + (v.commits / max) * run;
      const bend = zone - 2 - dy;
      const d = `M8 ${y0.toFixed(1)}H${Math.max(9, bend).toFixed(1)}L${zone - 2} ${y}H${end.toFixed(1)}`;
      let stops = '';
      for (let k = 1; k * step < v.commits; k++)
        stops += `<path class="tick" d="M${(zone + 3 + ((k * step) / max) * run).toFixed(2)} ${y - 1.4}v2.8"/>`;
      art += `<g class="c${i + 1} tr-grow" style="--i:${i}"><path class="ln" d="${d}"/>${stops}<circle class="end" cx="${end.toFixed(2)}" cy="${y}" r="2.6"/></g>`;
    });
    const hub = `<rect class="hub" x="3.5" y="${(mid - r.length * 1.8 - 2).toFixed(1)}" width="9" height="${(r.length * 3.6 + 4).toFixed(1)}" rx="4.5"/>`;
    return {
      H,
      svg: `<svg class="${cls}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="zone" d="M${zone} 3V${H - 2}"/>${art}${hub}</svg>`,
    };
  };
  const tall = draw('tall', 100, 22);
  const flat = draw('flat', 150, 20);
  const labels = r
    .map((v, i) => {
      const vars = `--i:${i};--t:${pct(((1 + i * 22) / tall.H) * 100)};--h:${pct((12.4 / tall.H) * 100)};--tw:${pct(((0.2 + i * 20) / flat.H) * 100)};--hw:${pct((11.6 / flat.H) * 100)}`;
      return (
        `<button type="button" class="tr-line c${i + 1} tr-in" style="${vars}" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}">` +
        `<span class="num" aria-hidden="true">${i + 1}</span><b title="${esc(v.name)}">${ends(v.name)}</b><em>${x.n(v.commits)}</em></button>`
      );
    })
    .join('');
  return (
    `<div class="tr-fit"><div class="tr-box tr-map" style="--r:${(100 / tall.H).toFixed(4)};--rw:${(150 / flat.H).toFixed(4)}" data-rove>${tall.svg}${flat.svg}${labels}</div></div>` +
    note(pl(x, 'tr.repos.scale', step), 8, 'tr-legend')
  );
}
