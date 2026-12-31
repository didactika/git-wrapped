/** The source. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { breakParts, esc } from '../../../shared/util';
import { dayLabel, dd } from '../../../screens/parts';
import { type Ctx } from '../../../screens';
import { mountain } from '../art/glyphs';
import { screen, head, mark, fitted, more } from './common';

/** A name that may break only where its own separators are. */
const soft = (s: string): string => breakParts(s).map(esc).join('<wbr>');

const signed = (x: Ctx, v: number): string => `${v >= 0 ? '+' : '−'}${x.n(Math.abs(v))}`;

export const sourceScreens: Pick<DesignModule['screens'], 'languages' | 'repos' | 'biggest' | 'lines' | 'words'> = {
  languages: (x) => {
    const all = x.s['code.languages'].slice(0, 5);
    const rest = Math.max(0, 100 - all.reduce((t, l) => t + l.pct, 0));
    const parts = [
      ...all.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
      ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
    ];
    const pane = (i: number): string => {
      const p = parts[i] as { name: string; pct: number; key: string };
      return `<button type="button" class="tm-split t${i}" style="--g:${Math.max(9, p.pct)};--i:${i}" data-d="${esc(p.key)}" aria-label="${esc(`${p.name} · ${x.d(p.pct)} %`)}"><span class="tm-nm" title="${esc(p.name)}">${esc(p.name)}</span><b>${x.d(p.pct)}<small>%</small></b></button>`;
    };
    // Panes of a split console: each one halves what is left, turn about, with an area that follows its share.
    const split = (i: number): string => {
      if (i === parts.length - 1) return pane(i);
      const left = parts.slice(i + 1).reduce((t, p) => t + Math.max(9, p.pct), 0);
      return `${pane(i)}<div class="tm-rest ${i % 2 ? 'a' : 'b'}" style="--g:${left}">${split(i + 1)}</div>`;
    };
    const top = x.s['code.languages'][0] as { name: string };
    return screen(
      'langs',
      head(x, 'du -sh ./*', `${esc(x.t('tm.langs.h'))} ${mark(esc(top.name))}`) +
        `<div class="tm-tmux" data-rove>${split(0)}</div>` +
        (x.s['code.languagesEstimated']
          ? `<p class="tm-foot tm-in" style="--i:8">${esc(x.t('s.languages.estimated'))}</p>`
          : ''),
    );
  },
  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5);
    const max = Math.max(1, ...r.map((v) => v.commits));
    const nodes = r
      .map(
        (v, i) =>
          `<li style="--i:${i}"><button type="button" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}">` +
          `<span class="tm-dir">${soft(v.name)}/</span><span class="tm-val">${esc(x.t('u.commits', { n: v.commits }))}</span><span class="tm-track"><i style="--w:${Math.max(3, Math.round((v.commits / max) * 100))};--i:${i}"></i></span></button></li>`,
      )
      .join('');
    return screen(
      'repos',
      head(x, 'tree -L 1 ~/repos', `${esc(x.t('s.repos.l1'))} ${esc(x.t('s.repos.l2'))}`) +
        `<div class="tm-tree"><p class="tm-root" aria-hidden="true">~/repos</p><ul data-rove>${nodes}</ul></div>`,
    );
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const changed = g.additions + g.deletions;
    const added = changed ? Math.round((g.additions / changed) * 100) : 100;
    return screen(
      'biggest',
      head(x, `git show --stat ${g.sha}`, `${esc(x.t('s.biggest.l1'))} ${mark(esc(x.t('s.biggest.l2')))}`) +
        `<div class="tm-commit tm-in" style="--i:3"${dd(x, 'commit:biggest')}><p class="tm-sha">commit ${esc(g.sha)}</p><p>${esc(dayLabel(x.locale, g.date))} · ${soft(g.repo)}</p><p class="tm-msg" title="${esc(g.message)}">${esc(g.message)}</p></div>` +
        `<div class="tm-mount">${mountain(changed ? g.deletions / changed : 0)}</div>` +
        `<div class="tm-stat tm-in" style="--i:6"><p><b class="a">+${x.n(g.additions)}</b><b class="d">−${x.n(g.deletions)}</b><span>${x.n(g.files)} ${esc(x.t('u.files'))}</span></p><div class="tm-ratio" aria-hidden="true"><i style="--w:${Math.max(2, Math.min(98, added))}"></i></div></div>`,
    );
  },
  lines: (x) => {
    const a = x.s['volume.additions'];
    const d = x.s['volume.deletions'];
    // A diff stat as large as the screen: of its signs, as many are a plus as the share of what was added.
    const CELLS = 320;
    const plus =
      a + d > 0 ? Math.max(a > 0 ? 1 : 0, Math.min(d > 0 ? CELLS - 1 : CELLS, Math.round((a / (a + d)) * CELLS))) : 0;
    const wall = Array.from({ length: CELLS }, (_, i) =>
      a + d === 0 ? '<i>·</i>' : i < plus ? '<i class="a">+</i>' : '<i class="d">−</i>',
    ).join('');
    const sum = (cls: string, sign: string, name: string, v: number) => {
      const figure = `${sign}${x.n(v)}`;
      return `<p class="tm-total ${cls}"><b style="${fitted(figure, 22)}" data-count="${v}" data-pre="${sign}">${figure}</b><small>${esc(name)}</small></p>`;
    };
    return screen(
      'lines',
      head(x, 'git diff --shortstat', esc(x.t('tm.lines.h'))) +
        `<div class="tm-totals tm-in" style="--i:3">${sum('a', '+', x.t('s.lines.added'), a)}${sum('d', '−', x.t('s.lines.deleted'), d)}</div>` +
        `<div class="tm-wall tm-in" style="--i:5" aria-hidden="true">${wall}</div>` +
        `<div class="tm-facts tm-in" style="--i:8"><p>${esc(x.t('s.lines.net'))} ${mark(signed(x, x.s['volume.net']))}</p>${more(x, 'lines', 9)}</div>`,
    );
  },
  words: (x) => {
    const w = x.s['text.words'];
    const top = w[0] as { word: string; count: number };
    const max = Math.max(1, top.count);
    const rest = w
      .slice(1, 13)
      .map(
        (v, i) =>
          `<li style="--i:${i}"><button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">` +
          `<span class="tm-val">${x.n(v.count)}</span><span class="tm-w" style="--s:${(v.count / max).toFixed(3)}" title="${esc(v.word)}">${esc(v.word)}</span></button></li>`,
      )
      .join('');
    return screen(
      'words',
      head(x, 'git log --format=%s | uniq -c', `${esc(x.t('s.words.l1'))} ${esc(x.t('tm.words.year'))}`) +
        `<div class="tm-top tm-in" style="--i:3" data-rove><button type="button" data-d="word:${esc(top.word)}" style="${fitted(top.word + '_', 30)}" aria-label="${esc(`${top.word} · ${x.t('s.words.times', { n: top.count })}`)}">` +
        `<span>${esc(top.word)}</span><i class="tm-cur"></i></button><p>${esc(x.t('s.words.times', { n: top.count }))}</p></div>` +
        (rest ? `<ul class="tm-list" data-rove>${rest}</ul>` : ''),
    );
  },
};
