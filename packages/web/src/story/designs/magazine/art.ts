/**
 * The illustrations of the issue: line drawings with flat washes, made of the fixed shapes below (no data goes into them).
 * Strokes take the colour of the page's ink, washes the light inks of the palette; `design.css` paints the classes.
 */

const r1 = (v: number) => Math.round(v * 10) / 10;
const p = (d: string, cls = '') => `<path${cls ? ` class="${cls}"` : ''} d="${d}"/>`;
const c = (cx: number, cy: number, r: number, cls = '') => `<circle${cls ? ` class="${cls}"` : ''} cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}"/>`;
const g = (cls: string, parts: string) => `<g class="${cls}">${parts}</g>`;

/** Engraver's shading of a circle: parallel strokes at 45 degrees on the side away from the light. */
export function hatchCircle(cx: number, cy: number, r: number, gap: number, from = 0): string {
  let d = '';
  for (let k = from * r; k < r - gap / 2; k += gap) {
    const half = Math.sqrt(r * r - k * k);
    const mx = cx + k * Math.SQRT1_2; const my = cy + k * Math.SQRT1_2;
    d += `M${r1(mx - half * Math.SQRT1_2)} ${r1(my + half * Math.SQRT1_2)}L${r1(mx + half * Math.SQRT1_2)} ${r1(my - half * Math.SQRT1_2)}`;
  }
  return p(d, 'hatch');
}

/** Vertical shading strokes under an edge. */
export function hatchBand(x: number, y: number, w: number, h: number, gap: number): string {
  let d = '';
  for (let i = 0; i <= w / gap; i++) d += `M${r1(x + i * gap)} ${y}l${-r1(h * 0.6)} ${h}`;
  return p(d, 'hatch');
}

/** The cover: a desk by a window, a lamp, a laptop, a cup that steams, a plant and a cat asleep on the books. */
export const coverArt = (): string => `<svg class="mz-art mz-cover-art" viewBox="0 0 240 180" aria-hidden="true">
${p('M52 134V54a52 46 0 0 1 104 0v80z', 'w-mint')}
${c(130, 44, 13, 'w-orange')}
${p('M52 134V54a52 46 0 0 1 104 0v80M104 8v126M52 82h104', 'line')}
${p('M56 104q16-14 32-2t28-8q18-4 36 12', 'thin')}
${g('mz-float', p('M66 40h20a7 7 0 0 0-10-7 9 9 0 0 0-10 7z', 'paper line'))}
${p('M6 136h228M14 136v40M226 136v40', 'line')}
${hatchBand(20, 137, 208, 8, 5)}
${g('mz-lamp', p('M164 66L136 136h58L188 82z', 'glow') + p('M176 136h30M192 136l14-42-27-32', 'line') + c(206, 94, 3, 'paper line') + p('M182 56l8 13-27 17c-9-9-7-22 3-28z', 'w-blue line') + p('M163 86q14 0 27-17', 'line'))}
${p('M84 136l6-42h52l6 42z', 'w-paper line')}
${c(116, 115, 5, 'w-pink line')}
${p('M76 136h80', 'bold')}
${p('M58 116h18v14a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z', 'w-pink line')}
${p('M58 120h-3a5 5 0 0 0 0 10h3', 'line')}
${g('mz-steam', p('M63 108c-5-6 5-9 0-16M71 110c-5-6 5-9 0-16', 'thin'))}
${p('M10 136v-10h40v10M14 126v-9h34v9M12 117v-9h38v9', 'w-paper line')}
${p('M12 108h38v-0', 'line')}
${g('mz-cat', p('M13 108c0-12 9-18 20-17 10 1 17 8 16 17z', 'w-orange line') + p('M13 103c-1-9 3-14 10-13l1-6 5 5h5l5-5 1 8c3 3 3 9 0 11', 'w-orange line') + p('M22 99q2 2 4 0M31 99q2 2 4 0M28 103h2', 'thin') + p('M49 108c6-1 7-9 2-11', 'line'))}
${'<g transform="translate(18 0)">'}${g('mz-sway', p('M212 116c-14-4-20-14-18-26 12 2 19 12 18 26z', 'w-mint line') + p('M208 118c-2-18 4-30 12-36 4 14 0 28-12 36z', 'w-mint line') + p('M208 118c-12 0-20-4-24-10 9-4 19-1 24 10z', 'w-mint line'))}
${p('M196 118h24l-4 18h-16z', 'w-paper line')}</g>
</svg>`;

/** A lark on its branch, singing. */
export const lark = (x: number, y: number): string => `<g transform="translate(${x} ${y})">${p('M2 34h40', 'line')}${p('M10 34c-2-12 4-20 14-21 3-7 11-7 13-2l7 1-6 3c1 9-6 17-16 18l-12 7z', 'w-orange line')}${c(31, 13, 1.3, 'dot')}${p('M14 24q8-3 14 3-8 6-14-3M22 33v2M27 32v3', 'thin')}${p('M44 6l5-4M46 12h6M41 2l1-5', 'thin')}</g>`;

/** An owl on its branch, wide awake. */
export const owl = (x: number, y: number): string => `<g transform="translate(${x} ${y})">${p('M0 34h40', 'line')}${p('M8 34c-4-12-2-25 3-28l-1-7 7 4h6l7-4-1 7c5 4 7 16 3 28z', 'w-mint line')}${c(15, 12, 5, 'paper line')}${c(25, 12, 5, 'paper line')}${c(15, 12, 1.6, 'dot')}${c(25, 12, 1.6, 'dot')}${p('M18.5 17l1.5 4 1.5-4z', 'w-orange line')}${p('M13 24q2 2 4 0M19 27q2 2 4 0M24 23q2 2 3 0M16 30q2 2 4 0', 'thin')}${p('M15 34v3M25 34v3', 'line')}</g>`;

/** The shapes of hair a portrait may have: drawn around a head of radius 11 centred on (0,-34). */
const HAIR = [
  'M-11.5-35c-1-9 5-13 12-13s13 4 11 14c-3-5-6-7-9-8-4 3-9 5-14 7z',
  'M-11-30c-6-8-2-19 11-19s17 11 11 19c0-7-1-10-3-12-5 3-11 2-14-1-3 3-4 8-5 13z',
  'M-13-22c-3-14-2-27 13-27s16 13 13 27l-5-2c3-9 1-14-1-17-4 3-10 3-14 0-2 3-4 9-1 17z',
  'M-11-37c-4-3-3-8 1-9 0-5 6-6 9-3 3-4 9-3 10 1 5 0 6 7 2 11-3-4-7-5-11-5s-8 1-11 5z',
  'M-11.5-34c0-9 4-13 11-13s12 3 11.5 13c-2-4-3-6-4-7-6 1-13 1-15-1-2 2-3 4-3.500 8zM6-47a6 6 0 1 1 8 6z',
  'M-11-33c-1-10 4-14 11-14s12 4 11 14l-3-6h-16z',
];

/**
 * A head-and-shoulders portrait, 40 wide and 50 tall, standing on (0,0): the same person always gets the same drawing.
 * `seed` is any number made from who it is.
 */
export function bust(seed: number, shirt: string): string {
  const hair = HAIR[seed % HAIR.length] as string;
  const glasses = (seed >>> 3) % 3 === 0 ? c(-4.5, -34, 3.2, 'thin') + c(4.5, -34, 3.2, 'thin') + p('M-1.300-34.500h2.600', 'thin') : c(-4, -34, 0.9, 'dot') + c(4, -34, 0.9, 'dot');
  const collar = (seed >>> 5) % 3 === 0 ? p('M-6-20l6 6 6-6', 'line') : (seed >>> 5) % 3 === 1 ? p('M-6-20q6 8 12 0', 'line') : p('M-7-20l4 8 3-7 3 7 4-8', 'line');
  return p('M-20 0c1-13 7-18 16-21v-5h8v5c9 3 15 8 16 21z', `${shirt} line`) + collar + c(0, -34, 11, 'paper line') + p(hair, 'hair') + glasses + p('M-1-33l-1 4h2', 'thin') + p('M-3.500-26.500q3.500 2.500 7 0', 'thin');
}

/** A closed envelope with its stamp, 40 wide and 26 tall. */
export const envelope = (wash: string): string => `<svg class="mz-art mz-env" viewBox="0 0 42 28" aria-hidden="true">${p('M1 1h40v26H1z', `${wash} line`)}${p('M1 2l20 14L41 2', 'line')}${p('M1 26l14-13M41 26L27 13', 'thin')}${p('M33 17h5v6h-5z', 'w-blue')}</svg>`;

/** A postmark: two rings and the wavy lines that cancel a stamp. */
export const postmark = (): string => `<svg class="mz-art mz-postmark" viewBox="0 0 90 44" aria-hidden="true">${c(22, 22, 20, 'spot-line')}${c(22, 22, 14, 'spot-line')}${p('M22 12v10l7 5', 'spot-line')}${p('M44 12q6-5 12 0t12 0 12 0 9 0M44 22q6-5 12 0t12 0 12 0 9 0M44 32q6-5 12 0t12 0 12 0 9 0', 'spot-line')}</svg>`;

/** A printer's flower between two rules. */
export const fleuron = (): string => `<svg class="mz-art mz-fleuron" viewBox="0 0 120 16" aria-hidden="true">${p('M0 8h44M76 8h44', 'thin')}${p('M60 1c3 4 3 10 0 14-3-4-3-10 0-14z', 'w-blue')}${p('M58 8c-4-6-10-5-12-1 3 3 8 3 12 1zM62 8c4-6 10-5 12-1-3 3-8 3-12 1z', 'w-blue')}</svg>`;

/** Sun and moon that head the two halves of the diary. */
export const sun = (): string => `<svg class="mz-art mz-orb" viewBox="0 0 24 24" aria-hidden="true">${c(12, 12, 5, 'w-orange line')}${p('M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2', 'line')}</svg>`;
export const moon = (): string => `<svg class="mz-art mz-orb" viewBox="0 0 24 24" aria-hidden="true">${p('M15 3a9.500 9.500 0 1 0 6 14A8 8 0 0 1 15 3z', 'w-mint line')}${c(20, 6, 1, 'dot')}${c(22, 11, 0.7, 'dot')}</svg>`;
