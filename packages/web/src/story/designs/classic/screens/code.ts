/** The code. */
import type { DesignModule } from '../../designs.types';
import { esc, rv } from '../../../shared/util';
import { A, V, B, hl, waffle, viewFor } from '../../../screens/parts';

export const codeScreens: Pick<DesignModule['screens'], 'languages' | 'repos' | 'pipes'> = {
  languages: (x) => {
    const w = waffle(x);
    const top = x.s['code.languages'][0] as { name: string };
    return (
      A(
        `<p class="k fi">${esc(x.t('s.languages.k'))}</p><p class="say">${rv(esc(x.t('s.languages.l1')), 0)}${rv(esc(x.t('s.languages.l2')) + ' ' + hl(esc(top.name)), 1)}</p>`,
      ) +
      V(`<div class="waffle">${w.cells}</div>`) +
      B(
        `<div class="leg" data-rove>${w.legend}</div>${x.s['code.languagesEstimated'] ? `<p class="foot est" style="margin-top:3cqw;font-size:2.8cqw;opacity:.7">${esc(x.t('s.languages.estimated'))}</p>` : ''}`,
      )
    );
  },
  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5);
    const max = Math.max(1, ...r.map((v) => v.commits));
    return (
      A(
        `<p class="k fi">${esc(x.t('s.repos.k'))}</p><p class="say">${rv(esc(x.t('s.repos.l1')), 0)}${rv(esc(x.t('s.repos.l2')), 1)}</p>`,
      ) +
      V(
        `<ol class="rank" data-rove>${r.map((v, i) => `<li style="--i:${i};--w:${Math.round((v.commits / max) * 100)}%">` + `<button type="button" class="rk" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}">` + `<span class="n">${i + 1}</span>` + `<b title="${esc(v.name)}">${esc(v.name)}</b>` + `<em>${x.n(v.commits)}</em>` + `<span class="t">` + `<i style="--w:${Math.round((v.commits / max) * 100)}%;--i:${i}"></i></span></button></li>`).join('')}</ol>`,
      )
    );
  },
  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number;
    const bad = Math.max(0, Math.min(10, Math.round(((100 - pct) / 100) * 30)));
    const badIdx = new Set<number>();
    for (let k = 0; k < bad; k++) badIdx.add(3 + k * 5);
    let dots = '';
    for (let i = 0; i < 30; i++) dots += `<i${badIdx.has(i) ? ' class="bad"' : ''} style="--i:${i}"></i>`;
    return (
      A(
        `<p class="k fi">${esc(x.t('s.pipes.k'))}</p><div class="huge" style="font-size:36cqw"><span class="hl" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</span></div><p class="say">${rv(esc(x.t('s.pipes.say')), 0)}</p>`,
      ) +
      V(
        `<div class="pipes">${dots}</div><div class="pillrow fi" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes">` + `<span>${esc(x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number }))}</span></button>` : `<span>${esc(x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number }))}</span>`}` +
          `${x.s['delivery.fixed'] ? `<span>${esc(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] }))}</span>` : ''}</div>`,
      )
    );
  },
};
