/** The handover. */
import type { DesignModule } from '../../designs.types';
import type { Ctx } from '../../../shared/ctx';
import { esc, rv } from '../../../shared/util';
import { A, V, B, traits, badgeCells, label, archetypeArt } from '../../../screens/parts';
import { sheet, title } from '../art/draw';
import { survey } from '../art/handover';

const archetypeName = (x: Ctx): string => {
  const a = x.b.profile.archetype;
  if (!a) return '';
  const m = x.b.profile.modifier;
  return label(x, 'archetype.' + a.id, a.id) + (m ? ' ' + label(x, 'modifier.' + m, m) : '');
};

export const handoverScreens: Pick<DesignModule['screens'], 'badges' | 'print' | 'archetype' | 'share'> = {
  badges: (x) => {
    const { earned, locked, cells } = badgeCells(x);
    const n = cells.length;
    const size = n <= 9 ? 's' : n <= 12 ? 'm' : n <= 24 ? 'l' : 'xl';
    return (
      A(
        `${sheet(x.t('bp.badges.k'))}${title(x.t('bp.badges.l1'), x.t(earned ? 'bp.badges.l2_n' : 'bp.badges.l2_0', { n: earned }))}`,
      ) +
      V(`<div class="bp-parts" data-rove data-size="${size}">${cells.join('')}</div>`) +
      B(`<p class="bp-foot fi" style="--i:9">${esc(locked ? x.t('s.badges.grey') : x.t('s.badges.all'))}</p>`)
    );
  },
  print: (x) =>
    A(
      `${sheet(x.t('bp.print.k'))}${title(x.t(x.s['volume.commits'] === 1 ? 'bp.print.l1_one' : 'bp.print.l1_other', { n: x.n(x.s['volume.commits']) }), x.t('bp.print.l2'))}`,
    ) +
    V(survey(x)) +
    B(
      `<p class="bp-notes fi" style="--i:7"><span>${esc(x.t('bp.print.x'))} →</span><span>${esc(x.t('bp.print.y'))} ↑</span></p>`,
    ),
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const name = label(x, 'archetype.' + a.id, a.id);
    return (
      A(
        `${sheet(x.t('bp.archetype.k'))}<p class="bp-you fi" style="--i:1">${esc(x.t('bp.archetype.you'))}</p>` +
          `<h4 class="say bp-h name">${rv(`<b>${esc(name)}</b>`, 1)}</h4>${x.b.profile.modifier ? `<p class="bp-mod">${rv(esc(label(x, 'modifier.' + x.b.profile.modifier, x.b.profile.modifier)), 2)}</p>` : ''}`,
      ) +
      V(
        `<div class="bp-front"><button type="button" class="fig" aria-label="${esc(name)}"><i class="guides" aria-hidden="true"></i>${archetypeArt(x, name)}</button></div>`,
      ) +
      B(
        `<div class="bp-dims" data-rove>${traits(x.s)
          .map(
            ([id, v], i) =>
              `<button type="button" class="trait" style="--w:${v}%;--i:${i}" data-d="trait:${id}"><span>${esc(x.t('trait.' + id))}</span><b>${v}</b><span class="t" aria-hidden="true"><i></i></span></button>`,
          )
          .join('')}</div>`,
      )
    );
  },
  share: (x) => {
    const name = archetypeName(x);
    return (
      `<canvas class="conf" aria-hidden="true"></canvas>` +
      A(`${sheet(x.t('bp.share.k'))}${title(x.t('bp.share.l1'), x.t('bp.share.l2'))}`) +
      V(
        `<div class="bp-record"><dl><div class="wide"><dt>${esc(x.t('bp.share.project'))}</dt>` +
          `<dd>Wrapped ${esc(x.b.period.label)}</dd></div><div class="wide">` +
          `<dt>${esc(x.t('bp.share.by'))}</dt><dd>${esc(x.name)}</dd></div>` +
          `<div class="num"><dt>${esc(x.t('s.share.commits'))}</dt><dd>${x.n(x.s['volume.commits'])}</dd></div>` +
          `<div class="num"><dt>${esc(x.t('s.share.days'))}</dt><dd>${x.n(x.s['volume.activeDays'])}</dd></div>${name ? `<div class="wide arch">` + `<dt>${esc(x.t('s.share.arch'))}</dt>` + `<dd>${esc(name)}</dd></div>` : ''}</dl><p class="stamp" aria-hidden="true">` +
          `<span>${esc(x.t('bp.share.stamp'))}</span></p></div>`,
      )
    );
  },
};
