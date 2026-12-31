/** The survey. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import { A, V, B, dd, more, dayLabel, monthName } from '../../../screens/parts';
import { cloud, dim, fx, sheet, svg, title } from '../art/draw';
import { tower, section, detail } from '../art/survey';
import { monthly, commits } from '../art/common';

const block = (rows: [string, string, string?][]): string =>
  `<dl class="bp-tb fi" style="--i:6">${rows.map(([k, v, cls]) => `<div${cls ? ` class="${cls}"` : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

export const surveyScreens: Pick<DesignModule['screens'], 'open' | 'lines' | 'commits' | 'biggest'> = {
  open: (x) =>
    A(`${sheet(x.t('bp.open.k'))}${title(x.t('bp.open.l1'), x.t('bp.open.l2'))}`) +
    V(tower(x)) +
    B(
      `${block([
        [x.t('bp.open.by'), x.name, 'wide'],
        [x.t('bp.open.period'), x.b.period.label],
        [x.t('bp.open.scale'), x.t('bp.open.scaleV')],
      ])}<p class="foot bp-foot fi" data-more style="--i:8">${esc(x.t('s.open.foot', { Tap: x.t(x.touch ? 'ui.tapCap' : 'ui.clickCap') }))}</p>`,
    ),
  lines: (x) => {
    const a = x.s['volume.additions'];
    const d = x.s['volume.deletions'];
    const net = x.s['volume.net'];
    return (
      A(`${sheet(x.t('bp.lines.k'))}${title(x.t('bp.lines.l1'), x.t('bp.lines.l2'))}`) +
      V(
        `<div class="bp-cut"><div class="tags"><p class="tag add fi" style="--i:2">` +
          `<em>${esc(x.t('s.lines.added'))}</em><b class="huge" data-count="${a}" data-pre="+">+${x.n(a)}</b></p><p class="tag del fi" style="--i:3">${svg(100, 40, cloud(5, 5, 90, 30, 4), 'ring', 'preserveAspectRatio="none" aria-hidden="true"')}` +
          `<em>${esc(x.t('s.lines.deleted'))}</em><b class="huge" data-count="${d}" data-pre="−">−${x.n(d)}</b></p></div>${section(x)}</div>`,
      ) +
      B(
        `<p class="bp-level fi" style="--i:5"><i aria-hidden="true"></i><span>${esc(x.t('bp.lines.net'))}</span><b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p>${more(x, 'lines', 7)}`,
      )
    );
  },
  commits: (x) => {
    const months = monthly(x);
    const max = Math.max(1, ...months.map((m) => m.v));
    const n = x.s['volume.commits'];
    const cols = months
      .map((m, i) => {
        const st = `style="--h:${fx(m.v ? Math.max(5, (m.v / max) * 100) : 0)}%;--i:${i}"`;
        const inner = '<span class="shaft"></span>';
        return m.v > 0
          ? `<button type="button" class="col${m.v === max ? ' pk cue' : ''}" ${st} data-d="month:${m.ym}" aria-label="${esc(`${monthName(x.locale, m.ym)} · ${commits(x, m.v)}`)}">${inner}</button>`
          : `<i class="col nil" ${st}></i>`;
      })
      .join('');
    return (
      A(`${sheet(x.t('bp.commits.k'))}${title(x.t('bp.commits.say'), x.t('bp.commits.say2'))}`) +
      V(
        `<div class="bp-elev"><div class="total" data-replay><b class="huge" data-count="${n}">${x.n(n)}</b><span>${esc(x.t(n === 1 ? 'bp.commits.unit_one' : 'bp.commits.unit_other'))}</span></div>${dim('', false, 'wide')}<div class="colonnade" data-rove>${cols}</div>` +
          `<div class="months" aria-hidden="true">${months.map((m) => `<span>${esc(monthName(x.locale, m.ym).slice(0, 1).toUpperCase())}</span>`).join('')}</div></div>`,
      ) +
      B(
        `<p class="bp-notes fi" style="--i:8">${x.s['volume.perDay'] > 0 ? `<span>${esc(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) }))}</span>` : ''}<span>${esc(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</span></p>${more(x, 'commits', 9)}`,
      )
    );
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const open = dd(x, 'commit:biggest');
    const tag = open ? 'button' : 'div';
    return (
      A(`${sheet(x.t('bp.biggest.k'))}${title(x.t('bp.biggest.l1'), x.t('bp.biggest.l2'))}`) +
      V(
        `<${tag}${open ? ` type="button" aria-label="${esc(`${g.message} · +${x.n(g.additions)} −${x.n(g.deletions)}`)}"` : ''}${open} class="bp-bubble">${detail(x, g.additions, g.deletions)}<span class="mark">${esc(x.t('bp.biggest.mark'))}</span></${tag}>`,
      ) +
      B(
        `<dl class="bp-spec fi" style="--i:5"><div class="msg">` +
          `<dt>${esc(x.t('bp.biggest.msg'))}</dt><dd title="${esc(g.message)}">${esc(g.message)}</dd></div>` +
          `<div><dt>${esc(x.t('bp.biggest.repo'))}</dt><dd title="${esc(g.repo)}">${esc(g.repo)}</dd></div>` +
          `<div><dt>${esc(x.t('bp.biggest.files'))}</dt><dd>${x.n(g.files)}</dd></div>` +
          `<div><dt>${esc(x.t('bp.biggest.date'))}</dt><dd>${esc(dayLabel(x.locale, g.date))}</dd></div></dl>`,
      )
    );
  },
};
