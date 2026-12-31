/** The harvest: tree, seed bank, emblem and sheet. */
import type { DesignModule } from '../../designs.types';
import type { Ctx } from '../../../shared/ctx';
import { esc, rv } from '../../../shared/util';
import { A, V, B, traits, badgeCells, label, archetypeArt } from '../../../screens/parts';
import { TWIG_LEAVES } from '../art/common';
import { head, plural, both, corner, card } from './common';
import { yearTree, greatLeaf, specimen, second } from '../art/harvest';

const archetypeName = (x: Ctx): string => {
  const a = x.b.profile.archetype;
  if (!a) return '';
  const m = x.b.profile.modifier;
  return label(x, 'archetype.' + a.id, a.id) + (m ? ' ' + label(x, 'modifier.' + m, m) : '');
};

export const harvestScreens: Pick<DesignModule['screens'], 'print' | 'badges' | 'archetype' | 'share'> = {
  print: (x) => {
    const n = x.s['volume.commits'];
    const capped = Object.values(x.s['calendar.days']).some((v) => v > TWIG_LEAVES);
    return (
      A(head(x, 'bo.print.k', x.t('bo.print.l1'), x.t(plural(n, 'bo.print.l2'), { n }))) +
      V(`<div class="bo-crown" data-rove>${both(yearTree(x, false), yearTree(x, true))}</div>`) +
      B(
        `<p class="bo-note fi" style="--i:7">${esc(x.t('bo.print.note'))}${capped ? ` ${esc(x.t('bo.print.cap', { n: TWIG_LEAVES }))}` : ''}</p>`,
      )
    );
  },
  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x);
    const n = cells.length;
    const size = n <= 9 ? 's' : n <= 20 ? 'm' : n <= 30 ? 'l' : 'xl';
    return (
      A(
        head(
          x,
          'bo.badges.k',
          x.t('bo.badges.l1'),
          x.t(earned ? plural(earned, 'bo.badges.l2') : 'bo.badges.l2_zero', { n: earned }),
        ),
      ) +
      V(`<div class="bo-seeds" data-rove data-size="${size}">${cells.join('')}</div>`) +
      B(`<p class="bo-note fi" style="--i:9">${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`)
    );
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id);
    const mod = x.b.profile.modifier;
    const sample = (v: number) => {
      let out = '';
      for (let i = 0; i < 10; i++)
        out += `<g transform="translate(${i * 24 + 3} 20) rotate(${i % 2 ? 22 : -22})"><path class="${i < Math.round(v / 10) ? 'full' : 'off'}" d="M0 0C5 -12 18 -11 27 0C18 11 5 12 0 0Z"/></g>`;
      return `<svg viewBox="0 0 248 40" aria-hidden="true"><path class="rib" d="M0 20H244"/>${out}</svg>`;
    };
    return (
      A(
        `<p class="bo-k fi"><span>${esc(x.t('bo.archetype.k'))}</span></p><p class="bo-you fi" style="--i:1">${esc(x.t('bo.archetype.you'))}</p><h4 class="say bo-h name">${rv(esc(name), 1)}</h4>${mod ? `<p class="bo-var">${rv(`var. <em>${esc(label(x, 'modifier.' + mod, mod))}</em>`, 2)}</p>` : ''}`,
      ) +
      V(
        `<div class="bo-species">${greatLeaf(a.id)}<button type="button" class="fig" aria-label="${esc(name)}">${archetypeArt(x, name)}</button></div>`,
      ) +
      B(
        `<div class="bo-traits" data-rove>${traits(x.s)
          .map(
            ([id, v], i) =>
              `<button type="button" class="sample fi" style="--i:${i + 3}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b>${sample(v)}</button>`,
          )
          .join('')}</div>`,
      )
    );
  },
  share: (x) => {
    const name = archetypeName(x);
    return (
      `<canvas class="conf" aria-hidden="true"></canvas>` +
      corner(x.b.person.id + 's1', 'round', 'bl') +
      corner(x.b.person.id + 's2', 'fern', 'tr') +
      A(head(x, 'bo.share.k', x.t('bo.share.l1'), x.t('bo.share.l2'))) +
      V(
        `<div class="bo-sheet">${specimen(x)}<div class="bo-aside">${second(x)}` +
          `${card([[x.t('bo.share.project'), `Wrapped ${esc(x.b.period.label)}`, 'wide'], [x.t('bo.share.by'), esc(x.name), 'wide'], [x.t('s.share.commits'), x.n(x.s['volume.commits']), 'num'], [x.t('s.share.days'), x.n(x.s['volume.activeDays']), 'num'], ...(name ? [[x.t('s.share.arch'), esc(name), 'wide kind'] as [string, string, string]] : [])])}</div></div>`,
      )
    );
  },
};
