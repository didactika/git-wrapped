/** The studio: cassettes, gatefold, ticket and knob. */
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import { A, V, B, more, dayLabel, monthName, periodMonths, viewFor } from '../../../screens/parts';
import type { Ctx } from '../../../shared/ctx';
import { polar, rainbow } from '../art/drawings';
import { tag, say, chip, figure, note, breakable } from './common';

/** A cassette for each month: the more was done, the more tape is wound on its left spool. */
export function commits(x: Ctx): string {
  const total = x.s['volume.commits'];
  const months = periodMonths(x.b);
  const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
  const vals = months.map((m) => by.get(m) ?? 0);
  const max = Math.max(1, ...vals);
  const tapes = months
    .map((m, i) => {
      const v = vals[i]!;
      const name = esc(monthName(x.locale, m));
      const r = v > 0 ? 6 + 8 * Math.sqrt(v / max) : 0;
      const inner =
        `<span class="vn-clabel"><span>${name}</span><b>${x.n(v)}</b></span><svg class="vn-spools" viewBox="0 0 60 30" aria-hidden="true"><rect class="win" x="1" y="1" width="58" height="28" rx="14"/>${r ? `<circle class="wound" cx="15" cy="15" r="${r.toFixed(1)}"/>` : ''}` +
        `<circle class="wound" cx="45" cy="15" r="7"/><circle class="hub" cx="15" cy="15" r="4.5"/>` +
        `<circle class="hub" cx="45" cy="15" r="4.5"/></svg>`;
      const cls = `vn-cass c${i % 4}${v === max && v > 0 ? ' pk' : ''}${v ? '' : ' none'}`;
      return v > 0
        ? `<button type="button" class="${cls}" style="--i:${i}" data-d="month:${m}" aria-label="${name} · ${esc(x.t('u.commits', { n: v }))}">${inner}</button>`
        : `<i class="${cls}" style="--i:${i}">${inner}</i>`;
    })
    .join('');
  return (
    A(
      `${tag(x.t('vn.commits.k'))}${say(esc(x.t('vn.commits.say')), 0)}<div class="vn-score">` +
        `<div class="vn-replay" data-replay><span class="vn-fig" style="--len:${Math.max(3, x.n(total).length)}" data-count="${total}">${x.n(total)}</span></div><p class="vn-unit">${esc(x.t(total === 1 ? 'vn.commit' : 'u.commitsWord'))}</p></div>`,
    ) +
    V(`<div class="vn-tapes" data-rove>${tapes}</div>`) +
    B(
      `<p class="vn-chips fi" style="--i:7">${x.s['volume.perDay'] > 0 ? chip(x.t('s.commits.perDay', { v: x.d(x.s['volume.perDay']) })) : ''}${chip(x.t('s.commits.repos', { n: x.s['volume.repos'] }))}</p>${more(x, 'commits', 8)}`,
    )
  );
}

/** A gatefold: what was added on one side and what was deleted on the other; the bend on each leaf has an area in proportion. */
export function lines(x: Ctx): string {
  const a = x.s['volume.additions'];
  const d = x.s['volume.deletions'];
  const max = Math.max(1, a, d);
  const net = x.s['volume.net'];
  const leaf = (cls: string, side: string, name: string, figureText: string, v: number) =>
    `<div class="vn-leaf ${cls}"><p class="vn-leafk">${esc(x.t('vn.side', { s: side }))}<span>${esc(name)}</span></p>${figure(figureText, 'vn-leafn')}${rainbow(cls === 'up' ? 100 : 0, v > 0 ? Math.max(0.16, Math.sqrt(v / max)) : 0)}</div>`;
  return (
    A(`${tag(x.t('vn.lines.k'))}${say(esc(x.t('s.lines.say')), 0)}`) +
    V(
      `<div class="vn-gate">${leaf('up', 'A', x.t('s.lines.added'), a > 0 ? `+${x.n(a)}` : x.n(a), a)}${leaf('down', 'B', x.t('s.lines.deleted'), d > 0 ? `−${x.n(d)}` : x.n(d), d)}</div>`,
    ) +
    B(
      `${note(`${esc(x.t('s.lines.net'))} <b class="vn-hi">${net > 0 ? '+' : net < 0 ? '−' : ''}${x.n(Math.abs(net))}</b>`)}${more(x, 'lines', 8)}`,
    )
  );
}

/** The ticket of the big night: the biggest commit. */
export function biggest(x: Ctx): string {
  const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
  const inner =
    `<span class="vn-main"><span class="vn-admit">${esc(x.t('vn.big.admit'))}</span><span class="vn-msg" title="${esc(g.message)}">${esc(g.message)}</span><span class="vn-meta">` +
    `<span>${breakable(g.repo)}</span><span>${esc(dayLabel(x.locale, g.date))}</span>` +
    `<span>${esc(g.sha)}</span></span></span><span class="vn-stub"><span class="add">${figure(`+${x.n(g.additions)}`, 'vn-mid')}` +
    `<small>${esc(x.t('s.lines.added'))}</small></span><span class="del">${figure(`−${x.n(g.deletions)}`, 'vn-mid')}` +
    `<small>${esc(x.t('s.lines.deleted'))}</small></span><span class="files">${figure(x.n(g.files), 'vn-mid')}` +
    `<small>${esc(x.t(g.files === 1 ? 'vn.file' : 'u.files'))}</small></span></span>`;
  return (
    A(`${tag(x.t('vn.big.k'))}${say(esc(x.t('vn.big.say')), 0)}`) +
    V(
      viewFor(x, 'commit:biggest')
        ? `<button type="button" class="vn-ticket" data-d="commit:biggest">${inner}</button>`
        : `<div class="vn-ticket">${inner}</div>`,
    )
  );
}

/** The volume of the amplifier, turned up to the share of pipelines that came out green. */
export function pipes(x: Ctx): string {
  const pct = x.s['delivery.successPct'] as number;
  const LEDS = 21;
  const lit = Math.round((pct / 100) * (LEDS - 1));
  const dots = Array.from({ length: LEDS }, (_, i) => {
    const [cx, cy] = polar(100, 100, 88, -135 + (i * 270) / (LEDS - 1));
    return `<circle class="led${i <= lit && pct > 0 ? ' on' : ''}" style="--i:${i}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6"/>`;
  }).join('');
  const turn = -135 + pct * 2.7;
  const grip = Array.from({ length: 36 }, (_, i) => {
    const [x1, y1] = polar(100, 100, 62, i * 10);
    const [x2, y2] = polar(100, 100, 69, i * 10);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }).join('');
  const total = x.t('s.pipes.total', { n: x.s['delivery.pipelines'] as number });
  return (
    A(
      `${tag(x.t('vn.pipes.k'))}<div class="vn-score fi" style="--i:1">${figure(`${Math.round(pct)} %`)}</div>${say(esc(x.t('s.pipes.say')), 2)}`,
    ) +
    V(
      `<svg class="vn-amp" viewBox="0 0 200 190" aria-hidden="true">${dots}<circle class="skirt" cx="100" cy="100" r="70"/>` +
        `<path class="grip" d="${grip}"/><circle class="knob" cx="100" cy="100" r="54"/><g transform="translate(100 100) rotate(${turn.toFixed(1)})">` +
        `<g class="vn-pointer"><rect x="-5" y="-50" width="10" height="30" rx="5"/></g></g>` +
        `<text x="30" y="184">0</text><text x="170" y="184" text-anchor="end">100</text></svg>`,
    ) +
    B(
      `<p class="vn-chips fi" style="--i:8">${viewFor(x, 'pipes') ? '' : chip(total)}` +
        `${x.s['delivery.fixed'] ? chip(x.t('s.pipes.fixed', { n: x.s['delivery.fixed'] })) : ''}</p>${viewFor(x, 'pipes') ? `<button type="button" class="dtl fi" data-more style="--i:9" data-d="pipes">` + `<span>${esc(total)}</span></button>` : ''}`,
    )
  );
}
