/** Drawings for this act. The press: tags, specimens, pod and pots. */
import type { Stats } from '@git-wrapped/core';
import type { Ctx } from '../../../shared/ctx';
import { esc } from '../../../shared/util';
import { art, bloom, f, fern, grow, leaf, place, rand, seed, sprig, stem } from './flora';
import type { Kind } from './flora.types';
import { commits } from './common';

/* ───── words: garden tags tied to twigs ───── */
export function tag(x: Ctx, v: { word: string; count: number }, i: number, max: number): string {
  const r = rand(v.word);
  const twig = art(
    'bo-twig',
    200,
    40,
    stem(
      [
        [-4, 14 + r() * 8],
        [60, 6 + r() * 14],
        [140, 16 + r() * 10],
        [204, 12 + r() * 8],
      ],
      6,
      6,
    ) +
      place(40 + r() * 40, 15, -38, leaf(24, 8, { detail: false })) +
      place(150 + r() * 20, 17, 32, leaf(20, 7, { detail: false })),
    'none',
  );
  return (
    `<li style="--i:${i};--drop:${f(i % 2 ? 5 : 1.5)};--k:${f(v.count / max)}">${twig}` +
    `<button type="button" class="tg" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">` +
    `<b class="${i ? '' : 'say'}" title="${esc(v.word)}">${esc(v.word)}</b><em>${x.n(v.count)}</em></button></li>`
  );
}

/* ───── biggest: a pod split open, a seed for every file ───── */
export function pod(x: Ctx, files: number): string {
  const r = rand(x.b.person.id + 'pod');
  const shown = Math.min(48, Math.max(1, files));
  const valve = (s: 1 | -1) =>
    `<path class="husk" d="M300 46C${300 + s * 210} 120 ${300 + s * 268} 390 300 590C${300 + s * 90} 420 ${300 + s * 92} 210 300 46Z"/>` +
    `<path class="pith" d="M300 74C${300 + s * 168} 150 ${300 + s * 208} 380 300 548C${300 + s * 108} 400 ${300 + s * 110} 215 300 74Z"/>` +
    `<path class="vn" d="M300 46C${300 + s * 190} 140 ${300 + s * 236} 390 300 590"/>`;
  let seeds = '';
  const rows = Math.ceil(shown / 2);
  for (let i = 0; i < shown; i++) {
    const s = i % 2 ? 1 : -1;
    const t = (Math.floor(i / 2) + 0.5) / rows;
    const py = 130 + t * 390;
    const belly = Math.sin(Math.PI * Math.min(0.96, t * 0.9 + 0.06));
    const px = 300 + s * (38 + 98 * belly * (shown > 20 && i % 4 > 1 ? 0.62 : 1)) + (r() - 0.5) * 12;
    const size = shown <= 8 ? 1.7 : shown <= 20 ? 1.25 : 0.9;
    seeds += place(px, py, s * -32 + (r() - 0.5) * 24, grow(seed(13 * size, 19 * size), i / 3));
  }
  const stalk =
    stem(
      [
        [300, 50],
        [296, 26],
        [320, 10],
        [350, 4],
      ],
      12,
      6,
    ) +
    place(312, 24, -160, leaf(150, 40, { kind: 'lance' })) +
    place(322, 16, 24, leaf(120, 34, { kind: 'lance' }));
  return `<svg class="bo-pod" viewBox="30 -20 540 630" aria-hidden="true">${stalk}<g class="valve l">${valve(-1)}</g><g class="valve r">${valve(1)}</g>${seeds}</svg>`;
}

/* ───── repos: potted plants, each as tall as its commits ───── */
const POTTED: (Kind | 'fern')[] = ['ovate', 'fern', 'round', 'lance', 'oak'];

export function potted(x: Ctx, repo: Stats['code.repos'][number], i: number, max: number): string {
  const r = rand(repo.name);
  const k = 0.28 + 0.72 * (repo.commits / max);
  const kind = POTTED[i % POTTED.length]!;
  const base = 230;
  const top = base - 200 * k;
  let body = '';
  if (kind === 'fern')
    for (const [ex, ey] of [
      [20, top + 40],
      [70, top],
      [122, top + 34],
    ] as const)
      body += fern(
        [
          [70, base],
          [70, base - 100 * k],
          [(70 + ex) / 2, ey],
          [ex, ey + 6],
        ],
        9,
        30 + 12 * k,
        r,
      );
  else
    body += sprig(
      [
        [70, base],
        [56, base - 80 * k],
        [86, base - 140 * k],
        [70, top],
      ],
      {
        leaves: Math.round(4 + 7 * k),
        len: kind === 'lance' ? 58 : kind === 'round' ? 32 : 46,
        w: kind === 'lance' ? 10 : kind === 'round' ? 20 : 19,
        kind,
        w0: 6,
        spread: 58,
        from: 0.12,
      },
      r,
    );
  if (i === 0) body += place(70, top, -90, grow(bloom(19, 8, r), 9));
  const pot = `<path class="pot" d="M34 ${base}H106L96 ${base + 62}Q95 ${base + 68} 89 ${base + 68}H51Q45 ${base + 68} 44 ${base + 62}Z"/><path class="rim" d="M28 ${base - 12}H112V${base + 4}H28Z"/><path class="shine" d="M45 ${base + 14}L52 ${base + 58}"/>`;
  return (
    `<li style="--i:${i}"><button type="button" class="potb" data-d="repo:${esc(repo.name)}" aria-label="${esc(`${repo.name} · ${commits(x, repo.commits)}`)}">${art('bo-pot', 140, 300, body + pot, 'xMidYMax meet')}` +
    `<b title="${esc(repo.name)}">${esc(repo.name)}</b><em>${x.n(repo.commits)}</em></button></li>`
  );
}
