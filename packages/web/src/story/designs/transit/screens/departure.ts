/** Departure: cover, network map, departures and branches. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, B, V, monthName, more, periodMonths, viewFor } from '../../../screens/parts';
import { tapVars } from '../../../screens';
import { kick, head, len } from './common';
import { t, note, pl, pct, fit } from '../art/common';
import { coverMap, repoMap } from '../art/departure';

/** Split-flap tiles for a short string. */
const flaps = (text: string, cls = ''): string =>
  `<span class="tr-flaps ${cls}" role="img" aria-label="${esc(text)}">${[...text].map((c, i) => `<i class="${/[0-9]/.test(c) ? '' : 'sep'}" style="--i:${i}" aria-hidden="true">${c.trim() ? esc(c) : '&#160;'}</i>`).join('')}</span>`;

export const departureScreens: Pick<DesignModule['screens'], 'open' | 'repos' | 'commits' | 'languages'> = {
  open: (x) =>
    A(`${kick(x, 'tr.open.k')}<h4 class="tr-mega tr-in" style="--i:1">${t(x, 'tr.open.title')}</h4>`) +
    V(
      `<div class="tr-atlas">${coverMap()}<div class="tr-plate tr-pop" style="--i:3"><small>${esc(x.name)}</small><b>${esc(x.b.period.label)}</b><span aria-hidden="true"><i class="c2"></i><i class="c3"></i><i class="c4"></i><i class="c6"></i></span></div></div>`,
    ) +
    B(
      `<p class="tr-go tr-in" data-more style="--i:6"><span class="on-tap">${t(x, 'tr.open.foot', tapVars(x))}</span><span class="on-side">${t(x, 'tr.open.footSide')}</span></p>`,
    ),
  repos: (x) =>
    A(
      `${kick(x, 'tr.repos.k')}${head(t(x, 'tr.repos.say'))}${note(esc(pl(x, 'tr.repos.count', x.s['volume.repos'])), 2, 'tr-sub')}`,
    ) + V(repoMap(x)),
  commits: (x) => {
    const months = periodMonths(x.b);
    const by = new Map(x.s['volume.monthly'].map((m) => [m.month, m.commits]));
    const vals = months.map((m) => by.get(m) ?? 0);
    const max = Math.max(1, ...vals);
    // The line runs to and fro: three stations across on a phone, four on a wide stage.
    const net = (cls: string, cols: number, cell: number, high: number) => {
      const rows = Math.ceil(months.length / cols);
      const at = (i: number): [number, number] => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        return [cell * ((row % 2 ? cols - 1 - col : col) + 0.5), high * row + 12];
      };
      let d = `M${at(0)[0]} ${at(0)[1]}`;
      for (let i = 1; i < months.length; i++) {
        const [px, py] = at(i - 1);
        const [qx, qy] = at(i);
        if (py === qy) d += `H${qx}`;
        else {
          const out = px > (cols * cell) / 2 ? 1 : -1;
          d += `C${px + out * cell * 0.62} ${py} ${qx + out * cell * 0.62} ${qy} ${qx} ${qy}`;
        }
      }
      const w = cols * cell;
      const h = rows * high;
      return {
        at,
        w,
        h,
        svg: `<svg class="${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="ln c1 tr-fade" d="${d}"/></svg>`,
      };
    };
    const tall = net('tall', 3, 33, 33);
    const flat = net('flat', 4, 36, 32);
    const stations = months
      .map((m, i) => {
        const v = vals[i]!;
        const [px, py] = tall.at(i);
        const [qx, qy] = flat.at(i);
        const style = `style="--i:${i};--x:${pct((px / tall.w) * 100)};--y:${pct((py / tall.h) * 100)};--xw:${pct((qx / flat.w) * 100)};--yw:${pct((qy / flat.h) * 100)};--d:${(v ? 0.34 + 0.66 * Math.sqrt(v / max) : 0.22).toFixed(2)}"`;
        const body = `<i class="disc" aria-hidden="true"></i><span><small>${esc(monthName(x.locale, m).replace('.', ''))}</small> <b>${x.n(v)}</b></span>`;
        return v > 0
          ? `<button type="button" class="tr-month tr-pop${v === max ? ' pk' : ''}" ${style} data-d="month:${m}" aria-label="${esc(`${monthName(x.locale, m)} · ${x.t('u.commits', { n: v })}`)}">${body}</button>`
          : `<div class="tr-month tr-pop nil" ${style}>${body}</div>`;
      })
      .join('');
    const total = x.n(x.s['volume.commits']);
    return (
      A(
        `${kick(x, 'tr.commits.k')}${head(t(x, 'tr.commits.say'))}<div class="tr-total ${len(total)}" data-replay>${flaps(total)}</div><p class="tr-unit tr-in" style="--i:3">${t(x, x.s['volume.commits'] === 1 ? 'tr.commits.unit1' : 'tr.commits.unit')}</p>`,
      ) +
      V(
        `<div class="tr-fit"><div class="tr-box tr-map tr-ring" style="--r:${(tall.w / tall.h).toFixed(4)};--rw:${(flat.w / flat.h).toFixed(4)}" data-rove>${tall.svg}${flat.svg}${stations}</div></div>`,
      ) +
      B(
        `<div class="tr-pills tr-in" style="--i:8">${x.s['volume.perDay'] > 0 ? `<span>${t(x, 's.commits.perDay', { v: x.d(x.s['volume.perDay']) })}</span>` : ''}${more(x, 'commits', 9, true)}</div>`,
      )
    );
  },
  languages: (x) => {
    const all = x.s['code.languages'];
    const top = all.slice(0, 5);
    const rest = Math.max(0, 100 - top.reduce((n, l) => n + l.pct, 0));
    const list = [
      ...top.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
      ...(all.length > 5 && rest >= 1
        ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }]
        : []),
    ];
    const sum = list.reduce((n, l) => n + l.pct, 0) || 1;
    const widths = list.map((l) => Math.max(1.3, Math.min(9, (l.pct / sum) * 24)));
    const H = list.length * 19 + 8;
    let right = 4 + widths.reduce((n, w) => n + w + 0.9, 0);
    let art = '';
    let labels = '';
    list.forEach((l, i) => {
      const w = widths[i]!;
      const cx = right - w / 2;
      right -= w + 0.9;
      const y = 20 + i * 19;
      const turn = 10;
      art +=
        `<g class="c${(i % 6) + 1}${l.key === 'langs:other' ? ' other' : ''} tr-fade" style="--i:${i}">` +
        `<path class="ln" style="stroke-width:${w.toFixed(2)}" d="M${cx.toFixed(2)} 3V${y - turn}Q${cx.toFixed(2)} ${y} ${(cx + turn).toFixed(2)} ${y}H46"/>` +
        `<circle class="end" cx="46" cy="${y}" r="3.3"/></g>`;
      const inner = `<b title="${esc(l.name)}">${esc(l.name)}</b><em>${x.d(l.pct)}&#160;%</em>`;
      const style = `style="--i:${i}"`;
      labels += `<div class="tr-at-row" style="top:${pct((y / H) * 100)}">${viewFor(x, l.key) ? `<button type="button" class="tr-lang tr-in" ${style} data-d="${esc(l.key)}">${inner}</button>` : `<div class="tr-lang tr-in" ${style}>${inner}</div>`}</div>`;
    });
    return (
      A(
        `${kick(x, 'tr.languages.k')}${head(`${t(x, 'tr.languages.say')} <span class="tr-hi">${esc(all[0]!.name)}</span>`)}`,
      ) +
      V(
        fit(100 / H, 'tr-branch', `<svg viewBox="0 0 100 ${H}" aria-hidden="true">${art}</svg>${labels}`, ' data-rove'),
      ) +
      B(note(t(x, x.s['code.languagesEstimated'] ? 's.languages.estimated' : 'tr.languages.foot'), 7))
    );
  },
};
