/** The press: tags, specimens, pod and pots. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import { A, V, B, dd, dayLabel } from '../../../screens/parts';
import { art, f, fern, rand, sprig } from '../art/flora';
import type { Curve, Kind } from '../art/flora.types';
import { head, card } from './common';
import { tag, pod, potted } from '../art/press';

export const pressScreens: Pick<DesignModule['screens'], 'words' | 'languages' | 'biggest' | 'repos'> = {
  words: (x) => {
    const w = x.s['text.words'].slice(0, 7);
    const max = Math.max(1, w[0]?.count ?? 1);
    return (
      A(head(x, 'bo.words.k', x.t('bo.words.l1'), x.t('bo.words.l2'))) +
      V(`<ul class="bo-tags" data-rove data-n="${w.length}">${w.map((v, i) => tag(x, v, i, max)).join('')}</ul>`) +
      B(`<p class="bo-note fi" style="--i:9">${esc(x.t('bo.words.note'))}</p>`)
    );
  },
  languages: (x) => {
    const langs = x.s['code.languages'].slice(0, 5);
    const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
    const parts = [
      ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
      ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
    ];
    const kinds: (Kind | 'fern')[] = ['ovate', 'fern', 'lance', 'oak', 'round', 'serrate'];
    const press = (i: number): string => {
      const r = rand(parts[i]!.name);
      const kind = kinds[i % kinds.length]!;
      const c: Curve = [
        [40, 232],
        [70, 170],
        [130, 110],
        [206, 30],
      ];
      const body =
        kind === 'fern'
          ? fern(c, 12, 62, r)
          : sprig(
              c,
              {
                leaves: kind === 'round' ? 8 : 7,
                len: kind === 'lance' ? 88 : kind === 'round' ? 46 : 70,
                w: kind === 'lance' ? 13 : kind === 'round' ? 29 : 27,
                kind,
                w0: 6,
                from: 0.14,
              },
              r,
            );
      return art('bo-leafp', 250, 250, body).replace('viewBox="0 0 250 250"', 'viewBox="22 14 214 226"');
    };
    const specimens = parts.map((p, i) => {
      const open = dd(x, p.key);
      const tagName = open ? 'button' : 'div';
      return `<${tagName}${open ? ` type="button"${open}` : ''} class="spec s${i}" style="--i:${i};--g:${f(Math.max(p.pct, 7))}">${press(i)}<span class="lab"><b title="${esc(p.name)}">${esc(p.name)}</b><em>${x.d(p.pct)}&#160;%</em></span></${tagName}>`;
    });
    return (
      A(head(x, 'bo.languages.k', x.t('bo.languages.l1'), parts[0]!.name)) +
      V(`<div class="bo-press" data-rove data-n="${parts.length}">${specimens.join('')}</div>`) +
      B(
        x.s['code.languagesEstimated']
          ? `<p class="bo-note fi" style="--i:8">${esc(x.t('s.languages.estimated'))}</p>`
          : '',
      )
    );
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const open = dd(x, 'commit:biggest');
    const tagName = open ? 'button' : 'div';
    return (
      A(head(x, 'bo.biggest.k', x.t('bo.biggest.l1'), x.t('bo.biggest.l2'))) +
      V(
        `<div class="bo-fruit"><${tagName}${open ? ` type="button" aria-label="${esc(`${g.message} · +${x.n(g.additions)} −${x.n(g.deletions)}`)}"` : ''}${open} class="podb">${pod(x, g.files)}</${tagName}>` +
          `<p class="bo-halves fi" style="--i:4"><span><b class="huge">+${x.n(g.additions)}</b>${esc(x.t('s.lines.added'))}</span>` +
          `<span><b class="huge">−${x.n(g.deletions)}</b>${esc(x.t('s.lines.deleted'))}</span></p></div>`,
      ) +
      B(
        card([
          [x.t('bo.biggest.msg'), `<span class="clip" title="${esc(g.message)}">${esc(g.message)}</span>`, 'wide'],
          [x.t('bo.biggest.repo'), `<span class="clip" title="${esc(g.repo)}">${esc(g.repo)}</span>`],
          [x.t('bo.biggest.date'), esc(dayLabel(x.locale, g.date))],
          [x.t('bo.biggest.files'), x.n(g.files)],
          [x.t('bo.biggest.seeds'), esc(g.files > 48 ? x.t('bo.biggest.some', { n: 48 }) : x.t('bo.biggest.each'))],
        ]),
      )
    );
  },
  repos: (x) => {
    const list = x.s['code.repos'].slice(0, 5);
    const max = Math.max(1, ...list.map((v) => v.commits));
    return (
      A(head(x, 'bo.repos.k', x.t('bo.repos.l1'), x.t('bo.repos.l2'))) +
      V(
        `<ol class="bo-shelf" data-rove data-n="${list.length}">${list.map((v, i) => potted(x, v, i, max)).join('')}</ol>`,
      ) +
      B(`<p class="bo-note fi" style="--i:9">${esc(x.t('bo.repos.note'))}</p>`)
    );
  },
};
