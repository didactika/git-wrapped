/** The features. */
import type { Stats } from '@git-wrapped/core';
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, dd, dayLabel, viewFor } from '../../../screens/parts';
import { kicker, headline, em, soft, many } from './common';

export const biggest: DesignModule['screens']['biggest'] = (x) => {
  const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
  const shown = Math.min(36, g.files);
  const pages = Array.from({ length: shown }, (_, i) => `<i style="--i:${i}"></i>`).join('');
  return (
    A(
      `${kicker(x, 'mz.biggest.k')}${headline([esc(x.t('s.biggest.l1')), em(esc(x.t('s.biggest.l2')))])}<p class="mz-by fi" style="--i:3"><span title="${esc(g.repo)}">${soft(g.repo)}</span><span>${esc(dayLabel(x.locale, g.date))} · ${esc(String(g.sha).slice(0, 8))}</span></p>`,
    ) +
    V(`<div class="mz-story"${dd(x, 'commit:biggest')}><blockquote class="mz-msg fi" style="--i:4" title="${esc(g.message)}"><span>${esc(g.message)}</span></blockquote>
      <figure class="fi" style="--i:5"><div class="mz-pages" aria-hidden="true">${pages}${g.files > shown ? '<em>…</em>' : ''}</div><figcaption>${esc(many(x, 'mz.biggest.fig', g.files))}</figcaption></figure>
      <p class="mz-delta${Math.max(x.n(g.additions).length, x.n(g.deletions).length) > 7 ? ' long' : ''} fi" style="--i:6"><span><b class="add">+${x.n(g.additions)}</b>${esc(x.t('mz.lines.added'))}</span><span><b class="del">−${x.n(g.deletions)}</b>${esc(x.t('mz.lines.deleted'))}</span></p></div>`)
  );
};

export const languages: DesignModule['screens']['languages'] = (x) => {
  const langs = x.s['code.languages'].slice(0, 5);
  const rest = Math.max(0, 100 - langs.reduce((t, l) => t + l.pct, 0));
  const parts = [
    ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
    ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
  ];
  const top = parts[0] as { name: string };
  const spines = parts
    .map(
      (p, i) =>
        `<div class="mz-spine mz-s${i}" style="--w:${p.pct};--i:${i}" aria-hidden="true"${dd(x, p.key)}><b>${i + 1}</b></div>`,
    )
    .join('');
  const legend = parts
    .map((p, i) => {
      const inner = `<sup>${i + 1}</sup><span class="ln" title="${esc(p.name)}">${esc(p.name)}</span><i></i><em>${x.d(p.pct)}&#160;%</em>`;
      return viewFor(x, p.key)
        ? `<li class="mz-s${i}"><button type="button" data-d="${esc(p.key)}">${inner}</button></li>`
        : `<li class="mz-s${i}"><span class="row">${inner}</span></li>`;
    })
    .join('');
  return (
    A(`${kicker(x, 'mz.languages.k')}${headline([esc(x.t('mz.languages.l1')), em(esc(top.name))])}`) +
    V(`<div class="mz-shelf">${spines}</div>`) +
    B(
      `<ul class="mz-leg fi" style="--i:6" data-rove>${legend}</ul>${x.s['code.languagesEstimated'] ? `<p class="mz-est fi" style="--i:7">${esc(x.t('s.languages.estimated'))}</p>` : ''}`,
    )
  );
};

export const repos: DesignModule['screens']['repos'] = (x) => {
  const r = x.s['code.repos'].slice(0, 5);
  const total = Math.max(1, x.s['volume.commits'], ...r.map((v) => v.commits));
  return (
    A(
      `${kicker(x, 'mz.repos.k')}${headline([esc(x.t('mz.repos.title'))], 'h2')}<p class="mz-dek fi" style="--i:2">${esc(x.t('mz.repos.dek'))}</p>`,
    ) +
    V(
      `<ol class="mz-toc${r.some((v) => x.n(v.commits).length > 5) ? ' long' : ''}" data-rove>${r.map((v, i) => `<li class="fi" style="--i:${3 + i}">` + `<button type="button" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}">` + `<b>${x.n(v.commits)}</b>` + `<span class="nm" title="${esc(v.name)}">${soft(v.name)}</span>` + `<span class="sh">${esc(x.t('mz.repos.share', { v: x.d(Math.round((v.commits / total) * 1000) / 10) }))}</span></button></li>`).join('')}</ol>`,
    )
  );
};

export const pipes: DesignModule['screens']['pipes'] = (x) => {
  const pct = Math.round(x.s['delivery.successPct'] as number);
  const n = x.s['delivery.pipelines'] as number;
  const fixed = x.s['delivery.fixed'] ?? 0;
  let edge = '';
  for (let i = 0; i < 48; i++) {
    const a = (i * Math.PI * 2) / 48;
    const r = i % 2 ? 94 : 99;
    edge += `${i ? 'L' : 'M'}${(100 + Math.cos(a) * r).toFixed(1)} ${(100 + Math.sin(a) * r).toFixed(1)}`;
  }
  let rule = '';
  for (let i = 0; i <= 50; i++) rule += `M${4 + i * 3.84} 14v${i % 5 === 0 ? 12 : 6}`;
  const total = esc(x.t('s.pipes.total', { n }));
  return (
    V(
      `<div class="mz-seal"><svg class="mz-art" viewBox="0 0 200 200" aria-hidden="true">` +
        `<path class="spot-line" d="${edge}Z"/><circle class="spot-line" cx="100" cy="100" r="86"/>` +
        `<circle class="spot-line" cx="100" cy="100" r="62"/>` +
        `<defs><path id="mz-ring" d="M100 100m-69 0a69 69 0 1 1 138 0a69 69 0 1 1-138 0"/></defs>` +
        `<text textLength="430" lengthAdjust="spacing"><textPath href="#mz-ring">${esc(x.t('mz.pipes.seal').toUpperCase())}</textPath></text></svg>` +
        `<p class="mz-pct"><span data-count="${pct}" data-suf=" %">${pct} %</span></p></div>`,
    ) +
    A(
      `${kicker(x, 'mz.pipes.k')}${headline([esc(x.t('mz.pipes.l1')), em(esc(x.t('mz.pipes.l2')))])}<p class="mz-dek fi" style="--i:3">${esc(x.t('mz.pipes.dek', { v: pct }))}</p>`,
    ) +
    B(
      `<svg class="mz-art mz-ruler fi" style="--i:4" viewBox="0 0 200 44" aria-hidden="true">` +
        `<path class="line" d="M4 14h192"/><path class="thin" d="${rule}"/><path class="w-blue" d="M${(4 + pct * 1.92).toFixed(1)} 13l-5-10h10z"/>` +
        `<text x="4" y="40">0</text><text x="100" y="40" text-anchor="middle">50</text><text x="196" y="40" text-anchor="end">100</text></svg>
      <div class="mz-counts fi" style="--i:6">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes"><span>${total}</span></button>` : `<span>${total}</span>`}${fixed ? `<span>${esc(x.t('s.pipes.fixed', { n: fixed }))}</span>` : ''}</div>`,
    )
  );
};
