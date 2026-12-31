/** What the screens of several acts share. */
import { esc, rv } from '../../../shared/util';

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const f2 = (v: number): string => v.toFixed(2);

/** Advance of each character of the poster lettering, in ems: it sizes the box of a figure drawn as one block. */
const advance = (ch: string): number =>
  /\d/.test(ch)
    ? ch === '1'
      ? 0.46
      : 0.65
    : ch === '.' || ch === ',' || ch === ' ' || ch === ' ' || ch === ' '
      ? 0.27
      : ch === '%'
        ? 0.96
        : ch === '+' || ch === '−'
          ? 0.66
          : 0.64;

const measure = (s: string): number => Math.max(46, Math.round([...s].reduce((t, c) => t + advance(c), 0) * 100));

/** A figure set as one solid block that fills its box whatever the number of digits. */
export function figure(text: string, cls = '', align = 'xMinYMid'): string {
  const w = measure(text);
  return `<svg class="po-fig ${cls}" viewBox="0 0 ${w} 86" preserveAspectRatio="${align} meet" role="img" aria-label="${esc(text)}"><text x="0" y="73.5" textLength="${w}" lengthAdjust="spacingAndGlyphs">${esc(text)}</text></svg>`;
}

/** The same figure turned a quarter, reading from the foot of the sheet upwards. */
export function upright(text: string, fit = 'xMinYMax meet', fat = 1): string {
  const w = measure(text);
  return (
    `<svg class="po-up" viewBox="0 0 ${f2(86 * fat)} ${w}" preserveAspectRatio="${fit}" role="img" aria-label="${esc(text)}">` +
    `<text transform="translate(${f2(73.5 * fat)} ${w}) rotate(-90)${fat === 1 ? '' : ` scale(1 ${fat})`}" x="0" y="0" textLength="${w}" lengthAdjust="spacingAndGlyphs">${esc(text)}</text></svg>`
  );
}

export const kicker = (text: string): string => `<p class="po-k">${esc(text)}</p>`;

/** The headline, one line of the grid per entry. `html` entries are already escaped. */
export const headline = (...lines: string[]): string =>
  `<h4 class="po-h h2">${lines.map((l, i) => rv(l, i)).join('')}</h4>`;

export const fact = (value: string, text: string): string =>
  `<div class="po-fact"><b>${value}</b><span>${text}</span></div>`;

/** A block of a ring between two radii and two angles (in turns, from twelve o'clock). */
export function block(r0: number, r1: number, a0: number, a1: number): string {
  const p = (r: number, a: number) => `${f2(r * Math.sin(a * 2 * Math.PI))} ${f2(-r * Math.cos(a * 2 * Math.PI))}`;
  return `M${p(r1, a0)}A${f2(r1)} ${f2(r1)} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${f2(r0)} ${f2(r0)} 0 0 0 ${p(r0, a0)}Z`;
}
