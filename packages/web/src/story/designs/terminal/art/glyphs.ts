/** Lettering made of character cells: big figures and small pictures drawn as SVG blocks, so no font has to carry them. */
import { esc } from '../../../shared/util';

const rows = (s: string): string[] => s.split(' ');

/** Figures six cells wide and seven tall, with the upright strokes two cells thick. */
const FIGURES: Record<string, string[]> = {
  '0': rows('111111 110011 110011 110011 110011 110011 111111'),
  '1': rows('001100 111100 001100 001100 001100 001100 111111'),
  '2': rows('111111 000011 000011 111111 110000 110000 111111'),
  '3': rows('111111 000011 000011 011111 000011 000011 111111'),
  '4': rows('110011 110011 110011 111111 000011 000011 000011'),
  '5': rows('111111 110000 110000 111111 000011 000011 111111'),
  '6': rows('111111 110000 110000 111111 110011 110011 111111'),
  '7': rows('111111 000011 000011 000110 001100 001100 001100'),
  '8': rows('111111 110011 110011 111111 110011 110011 111111'),
  '9': rows('111111 110011 110011 111111 000011 000011 111111'),
  ':': rows('00 11 11 00 11 11 00'),
  '.': rows('00 00 00 00 00 11 11'),
  ',': rows('00 00 00 00 11 11 01'),
  '%': rows('110001 110011 000110 001100 011000 110011 100011'),
  '+': rows('000000 001100 001100 111111 001100 001100 000000'),
  '-': rows('00000 00000 00000 11111 00000 00000 00000'),
  ' ': rows('00 00 00 00 00 00 00'),
};

const CELL_H = 1.3;

/** A figure in block characters. Anything it has no glyph for leaves a narrow space. */
export function blocks(text: string, label = text, cls = ''): string {
  let at = 0;
  let shade = '';
  let face = '';
  for (const ch of text.replace(/[−–]/g, '-')) {
    const g = FIGURES[ch] ?? (FIGURES[' '] as string[]);
    const w = (g[0] as string).length;
    for (let c = 0; c < w; c++) {
      let under = '';
      let over = '';
      g.forEach((line, r) => {
        if (line[c] !== '1') return;
        const x = at + c;
        const y = +(r * CELL_H).toFixed(2);
        under += `<rect x="${x + 0.42}" y="${+(y + 0.5).toFixed(2)}" width="1.02" height="${CELL_H + 0.02}"/>`;
        over += `<rect x="${x}" y="${y}" width="1.03" height="${CELL_H + 0.03}"/>`;
      });
      if (over) {
        shade += `<g style="--c:${at + c}">${under}</g>`;
        face += `<g style="--c:${at + c}">${over}</g>`;
      }
    }
    at += w + 1;
  }
  const width = Math.max(1, at - 1) + 0.42;
  return `<svg class="tm-big ${cls}" viewBox="0 0 ${+width.toFixed(2)} ${+(7 * CELL_H + 0.5).toFixed(2)}" preserveAspectRatio="xMinYMid meet" role="img" aria-label="${esc(label)}"><g class="tm-shade">${shade}</g><g class="tm-face">${face}</g></svg>`;
}

/** Pictures of the chronotype, one letter for each cell: `#` the body, `o` the second tone. */
const SPRITES: Record<'owl' | 'lark' | 'day', string[]> = {
  owl: rows(
    '.##..........##. .###........###. .##############. ################ ##oooo####oooo## #oo..oo##oo..oo# #oo..oo##oo..oo# ##oooo#oo#oooo## ################ ##o#o#o##o#o#o## ###o#o####o#o### .##############. ..############.. ....oo....oo....',
  ),
  lark: rows(
    '.........####... ........######.. .......###o####. .......######ooo .......#######.. ......#######... ##...########... ###.#########... .###########.... ..#########..... ...#######...... .....o..o....... .....o..o....... ....oo.oo.......',
  ),
  day: rows(
    '.......##....... .......##....... ..##........##.. ..###..##..###.. ....########.... ....###oo###.... ...###oooo###... ##.###oooo###.## ##.###oooo###.## ...###oooo###... ....########.... ..###..##..###.. ..##........##.. .......##.......',
  ),
};

export function sprite(kind: 'owl' | 'lark' | 'day', label: string): string {
  let out = '';
  SPRITES[kind].forEach((line, r) => {
    let cells = '';
    [...line].forEach((ch, c) => {
      if (ch !== '.') cells += `<rect class="${ch === 'o' ? 'o' : 'b'}" x="${c}" y="${r}" width="1.04" height="1.04"/>`;
    });
    out += `<g style="--c:${r}">${cells}</g>`;
  });
  return `<svg class="tm-sprite" viewBox="0 0 16 14" role="img" aria-label="${esc(label)}">${out}</svg>`;
}

const RIDGE = [1, 2, 3, 4, 5, 7, 8, 9, 8, 7, 6, 7, 8, 10, 11, 13, 14, 13, 12, 11, 9, 8, 7, 8, 9, 8, 6, 5, 3, 2, 1];

/** A mountain of blocks, split into what was added (above) and what was deleted (its base) in their real proportion. */
export function mountain(deletedShare: number): string {
  const total = RIDGE.reduce((t, h) => t + h, 0);
  let base = 0;
  let sum = 0;
  while (base < 14 && sum < total * deletedShare) {
    sum += RIDGE.filter((h) => h > base).length;
    base++;
  }
  let out = '';
  RIDGE.forEach((h, c) => {
    let cells = '';
    for (let r = 0; r < h; r++)
      cells += `<rect class="${r < base ? 'd' : 'a'}" x="${c}" y="${+((13 - r) * 1.3).toFixed(2)}" width=".84" height="1.14"/>`;
    out += `<g style="--c:${c}">${cells}</g>`;
  });
  return `<svg class="tm-peak" viewBox="0 0 30.84 18.04" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}
