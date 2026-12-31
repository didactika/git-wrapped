/** Works: track, freight, signals and plates. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc } from '../../../shared/util';
import { A, B, V, dayLabel, dd, monthName, more, periodMonths, viewFor } from '../../../screens/parts';
import { t, pct, note, pl } from '../art/common';
import { len, kick, head } from './common';

export const worksScreens: Pick<DesignModule['screens'], 'lines' | 'biggest' | 'pipes' | 'words'> = {
  lines: (x) => {
    const a = x.s['volume.additions'];
    const d = x.s['volume.deletions'];
    const net = x.s['volume.net'];
    const top = Math.max(1, a, d);
    const track = (key: string, sign: string, v: number, cls: string, i: number) => {
      const txt = `${sign}${x.n(v)}`;
      return (
        `<div class="tr-work ${cls} tr-in" style="--i:${i}"><p><small>${t(x, key)}</small><b class="${len(txt)}" data-count="${v}" data-pre="${sign}">${txt}</b></p>` +
        `<div class="bed" aria-hidden="true"><i class="tr-wipe" style="--i:${i};width:${pct(v ? Math.max(3, (v / top) * 100) : 0)}"></i></div></div>`
      );
    };
    return (
      A(`${kick(x, 'tr.lines.k')}${head(t(x, 'tr.lines.say'))}`) +
      V(
        `<div class="tr-fit"><div class="tr-works"><span class="hazard" aria-hidden="true"></span>${track('tr.lines.laid', '+', a, 'laid', 2)}${track('tr.lines.lifted', '−', d, 'lifted', 3)}` +
          `<p class="tr-balance tr-in" style="--i:5"><span>${t(x, 'tr.lines.net')}</span><b>${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b></p><span class="hazard" aria-hidden="true"></span></div></div>`,
      ) +
      B(more(x, 'lines', 8))
    );
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    const cars = Math.max(1, Math.min(48, g.files));
    const size = Math.max(1, g.additions + g.deletions);
    const added = Math.round((g.additions / size) * cars);
    const wagons = Array.from(
      { length: cars },
      (_, i) => `<i class="${i < added ? 'add' : 'del'} tr-in" style="--i:${i % 16}"></i>`,
    ).join('');
    const stat = (key: string, value: string, cls = '') =>
      `<div class="${cls}"><small>${t(x, key)}</small><b class="${len(value)}">${value}</b></div>`;
    return (
      A(`${kick(x, 'tr.biggest.k')}${head(t(x, 'tr.biggest.say'))}`) +
      V(
        `<div class="tr-fit"><div class="tr-freight"><div class="tr-ticket tr-pop" style="--i:2"${dd(x, 'commit:biggest')}>` +
          `<p class="t1"><span>${t(x, 'tr.biggest.ticket')}</span>` +
          `<span>${esc(dayLabel(x.locale, g.date))}</span></p><p class="msg" title="${esc(g.message)}">${esc(g.message)}</p>` +
          `<p class="repo" title="${esc(g.repo)}">${esc(g.repo)} · ${esc(g.sha.slice(0, 7))}</p>` +
          `<div class="stats">${stat('s.lines.added', `+${x.n(g.additions)}`, 'add')}${stat('s.lines.deleted', `−${x.n(g.deletions)}`, 'del')}${stat('tr.biggest.files', x.n(g.files))}</div></div>` +
          `<div class="tr-wagons" aria-hidden="true" style="--cols:${cars <= 8 ? cars : cars <= 24 ? 8 : 12}">${wagons}</div></div></div>`,
      ) +
      B(note(esc(g.files <= cars ? pl(x, 'tr.biggest.cars', g.files) : x.t('tr.biggest.more', { n: x.n(cars) })), 8))
    );
  },
  pipes: (x) => {
    const ok = x.s['delivery.successPct'] as number;
    const runs = x.s['delivery.pipelines'] as number;
    const monthly = x.s['delivery.monthly'] ?? [];
    const rows = periodMonths(x.b)
      .map((ym) => monthly.find((m) => m.month === ym))
      .filter((m): m is NonNullable<typeof m> => !!m && m.ok + m.failed > 0);
    const busiest = Math.max(1, ...rows.map((m) => m.ok + m.failed));
    const log = rows.length
      ? rows
          .map(
            (m, i) =>
              `<div class="tr-sec tr-in" style="--i:${i}"><span class="mth">${esc(monthName(x.locale, m.month).replace('.', ''))}</span>` +
              `<span class="trk" aria-hidden="true"><i class="g" style="width:${pct((m.ok / busiest) * 100)}"></i>${m.failed ? `<i class="r" style="width:${pct(Math.max(3, (m.failed / busiest) * 100))}"></i>` : ''}</span>` +
              `<span class="f">${m.failed ? x.n(m.failed) : ''}</span></div>`,
          )
          .join('')
      : `<div class="tr-lamps" aria-hidden="true">${Array.from({ length: 30 }, (_, i) => `<i class="${i < Math.round((ok / 100) * 30) ? 'g' : 'r'} tr-pop" style="--i:${i}"></i>`).join('')}</div>`;
    return (
      A(
        `${kick(x, 'tr.pipes.k')}<div class="tr-signal tr-in" style="--i:1"><span class="head" aria-hidden="true"><i></i><i></i><i class="lit"></i></span><p class="tr-pct" data-count="${Math.round(ok)}" data-suf=" %">${Math.round(ok)} %</p></div>${head(t(x, 'tr.pipes.say'), 2)}`,
      ) +
      V(
        `<div class="tr-fit"><div class="tr-panel">${rows.length ? `<p class="key" aria-hidden="true"><span class="g">${t(x, 'tr.pipes.ontime')}</span><span class="r">${t(x, 'tr.pipes.cut')}</span></p>` : ''}${log}</div></div>`,
      ) +
      B(
        `<div class="tr-pills tr-in" style="--i:8">${viewFor(x, 'pipes') ? `<button type="button" class="dtl" data-d="pipes">` + `<span>${t(x, 's.pipes.total', { n: runs })}</span></button>` : `<span>${t(x, 's.pipes.total', { n: runs })}</span>`}` +
          `${x.s['delivery.fixed'] ? `<span>${t(x, 's.pipes.fixed', { n: x.s['delivery.fixed'] })}</span>` : ''}</div>`,
      )
    );
  },
  words: (x) => {
    const w = x.s['text.words'].slice(0, 12);
    const top = w[0]!;
    const max = Math.max(1, top.count);
    const plate = (v: { word: string; count: number }, i: number) => {
      const size = i === 0 ? '' : ` style="--i:${i};--s:${(0.55 + 0.45 * (v.count / max)).toFixed(2)}"`;
      return (
        `<button type="button" class="tr-enamel c${(i % 5) + 1}` +
        `${i === 0 ? ' top' : ''}${v.word.length > 14 ? ' long huge-word' : v.word.length > 9 ? ' long' : ''} tr-pop"${i === 0 ? ' style="--i:0"' : size} data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">${i === 0 ? `<small>${t(x, 'tr.words.next')}</small>` : ''}` +
        `<b>${esc(v.word)}</b><em>${x.n(v.count)}</em></button>`
      );
    };
    return (
      A(`${kick(x, 'tr.words.k')}${head(t(x, 'tr.words.say'))}`) +
      V(`<div class="tr-fit"><div class="tr-wall" data-rove>${w.map(plate).join('')}</div></div>`) +
      B(note(t(x, 'tr.words.foot'), 8))
    );
  },
};
