/** The work. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { esc, hashStr, rng } from '../../../shared/util';
import { A, V, B, dayLabel, dd, more, viewFor } from '../../../screens/parts';
import { GREEK, circle, f, fig, head, legend, line, note, polar, roman, star, svg, text } from '../art/kit';
import { num } from './common';
import { balance, comet, regions } from '../art/work';
import { total, spot } from '../art/common';

export const workScreens: Pick<
  DesignModule['screens'],
  'lines' | 'biggest' | 'words' | 'languages' | 'repos' | 'pipes'
> = {
  lines: (x) => {
    const a = x.s['volume.additions'];
    const d = x.s['volume.deletions'];
    const net = x.s['volume.net'];
    const side = (mark: string, name: string, v: number, pre: string, i: number) =>
      `<div class="cos-in" style="--i:${i}"><p class="v">${num(x, v, '', pre)}</p><p class="n">${mark}<span>${esc(name)}</span></p></div>`;
    return (
      A(head(x, 'lines', esc(x.t('cos.lines.say')))) +
      V(
        fig(balance(x)) +
          `<div class="cos-pans">${side(svg('-6 -6 12 12', star(0, 0, 5.6, 'cos-dot hi', 4, 0.36)), x.t('cos.lines.added'), a, '+', 3)}${side(svg('-6 -6 12 12', circle(0, 0, 3.6, 'cos-ln bold')), x.t('cos.lines.deleted'), d, '−', 4)}</div>`,
      ) +
      B(
        `<div class="cos-side">${note(`<i>${esc(x.t('s.lines.net'))}</i> <b class="cos-net">${net >= 0 ? '+' : '−'}${x.n(Math.abs(net))}</b>`, 6, 'cos-mark')}${more(x, 'lines', 7)}</div>`,
      )
    );
  },
  biggest: (x) => {
    const g = x.s['code.biggest'] as NonNullable<Stats['code.biggest']>;
    return (
      A(head(x, 'biggest', esc(x.t('cos.biggest.say')))) +
      V(
        fig(comet(x, g)) +
          `<button type="button" class="cos-obs cos-in" style="--i:3"${dd(x, 'commit:biggest')}><q title="${esc(g.message)}">${esc(g.message)}</q><span title="${esc(g.repo)}">${esc(g.repo)}</span><span>${esc(`${g.sha} · ${dayLabel(x.locale, g.date)}`)}</span></button>`,
      ) +
      B(
        legend([
          { mark: 'I', name: x.t('s.lines.added'), value: num(x, g.additions, '', '+') },
          { mark: 'II', name: x.t('s.lines.deleted'), value: num(x, g.deletions, '', '−') },
          { mark: 'III', name: x.t(g.files === 1 ? 'cos.biggest.file' : 'cos.biggest.files'), value: num(x, g.files) },
        ]),
      )
    );
  },
  words: (x) => {
    const w = x.s['text.words'].slice(0, 12);
    const max = Math.max(1, ...w.map((v) => v.count));
    const top = w[0]!;
    const rows = w
      .map((v, i) => {
        const size = Math.sqrt(v.count / max);
        return (
          `<li class="cos-in" style="--i:${i + 1}"><button type="button" data-d="word:${esc(v.word)}" aria-label="${esc(`${v.word} · ${x.t('s.words.times', { n: v.count })}`)}">` +
          `<span class="g">${GREEK[i]}</span><span class="s">${svg('-10 -10 20 20', size > 0.6 ? star(0, 0, 4 + size * 5.6, 'cos-dot', 8, 0.4) : circle(0, 0, 1.6 + size * 5, 'cos-dot'))}</span>` +
          `<span class="n" title="${esc(v.word)}">${esc(v.word)}</span>` +
          `<span class="v">${x.n(v.count)}</span></button></li>`
        );
      })
      .join('');
    return (
      A(head(x, 'words', `${esc(x.t('cos.words.say'))} <em>${esc(top.word)}</em>`)) +
      V(fig(`<ol class="cos-cat" data-rove style="--rows:${Math.max(6, w.length)}">${rows}</ol>`, 'cos-catbox')) +
      B(note(esc(x.t(top.count === 1 ? 'cos.words.note1' : 'cos.words.note', { n: x.n(top.count) })), 9))
    );
  },
  languages: (x) => {
    const langs = x.s['code.languages'].slice(0, 5);
    const rest = Math.max(0, 100 - total(langs.map((l) => l.pct)));
    const parts = [
      ...langs.map((l) => ({ name: l.name, pct: l.pct, key: `lang:${l.name}` })),
      ...(rest >= 1 ? [{ name: x.t('s.languages.other'), pct: Math.round(rest * 10) / 10, key: 'langs:other' }] : []),
    ];
    const boxes = regions(
      parts.map((p) => Math.max(p.pct, 4)),
      3,
      3,
      114,
      114,
    );
    const r = rng(hashStr(x.b.person.id) + 3);
    let map = '';
    parts.forEach((p, k) => {
      const [bx, by, bw, bh] = boxes[k]!;
      const mx = bx + bw / 2;
      const my = by + bh / 2;
      let sky = '';
      const n = Math.max(1, Math.round(p.pct * 1.1));
      for (let i = 0; i < n; i++) {
        let px = bx + 2.4 + r() * Math.max(1, bw - 4.8);
        let py = by + 2.4 + r() * Math.max(1, bh - 4.8);
        if (Math.hypot(px - mx, py - my) < 8) {
          px = bx + 2.4 + r() * 3;
          py = by + 2.4 + r() * Math.max(1, bh - 4.8);
        }
        sky += i % 7 === 0 ? star(px, py, 2.4, 'cos-dot', 4, 0.3) : circle(px, py, 0.55 + r() * 0.5, 'cos-dot');
      }
      const fits = bw > 13 && bh > 13;
      const body = `<rect class="cos-region r${k}" x="${f(bx)}" y="${f(by)}" width="${f(bw)}" height="${f(bh)}"/>${sky}${fits ? circle(mx, my, 6.4, 'cos-knock') + text(mx, my + 2.2, roman(k + 1), 'cos-rom') : ''}`;
      map += `<g class="cos-rise" style="--i:${k + 1}">${spot(x, p.key, `${p.name} · ${x.d(p.pct)} %`, body)}</g>`;
    });
    let frame = `<rect class="cos-ln bold" x="0" y="0" width="120" height="120" style="fill:none"/>`;
    let marks = '';
    for (let i = 0; i <= 38; i++) {
      const v = 3 + i * 3;
      marks += `M${v} 0v3M${v} 117v3M0 ${v}h3M117 ${v}h3`;
    }
    frame += `<path class="cos-tick" d="${marks}"/>`;
    return (
      A(head(x, 'languages', `<em>${esc(parts[0]!.name)}</em> ${esc(x.t('cos.languages.say'))}`)) +
      V(fig(svg('-.5 -.5 121 121', map + frame, '', ` role="group" aria-label="${esc(x.t('slide.languages'))}"`))) +
      B(
        `<div class="cos-side">${legend(
          parts.map((p, k) => ({
            mark: roman(k + 1),
            name: p.name,
            value: `${x.d(p.pct)}&#160;%`,
            ...(viewFor(x, p.key) ? { key: p.key } : {}),
          })),
          'two',
        )}${x.s['code.languagesEstimated'] ? note(esc(x.t('s.languages.estimated')), 9, 'small') : ''}</div>`,
      )
    );
  },
  repos: (x) => {
    const r = x.s['code.repos'].slice(0, 5);
    const max = Math.max(1, ...r.map((v) => v.commits));
    const rows = r
      .map((v, i) => {
        const size = Math.sqrt(v.commits / max);
        const at = (v.commits / max) * 100;
        return (
          `<li class="cos-in" style="--i:${i + 1}"><button type="button" data-d="repo:${esc(v.name)}" aria-label="${esc(`${v.name} · ${x.t('u.commits', { n: v.commits })}`)}">` +
          `<span class="h"><span class="r">${roman(i + 1)}</span>` +
          `<span class="n" title="${esc(v.name)}">${esc(v.name)}</span>` +
          `<span class="v">${x.n(v.commits)}</span></span><span class="cos-scale">` +
          `<span class="cos-rule"></span><span class="cos-run" style="width:${f(at)}%"></span>` +
          `<span class="cos-mag" style="left:${f(at)}%;--s:${f(0.45 + size * 0.55)}">${svg('-12 -12 24 24', (i === 0 ? circle(0, 0, 11, 'cos-ln hi') : '') + star(0, 0, 9, i === 0 ? 'cos-dot hi' : 'cos-dot', i < 2 ? 8 : 4, i < 2 ? 0.42 : 0.3))}</span></span></button></li>`
        );
      })
      .join('');
    return (
      A(head(x, 'repos', esc(x.t(r.length === 1 ? 'cos.repos.say1' : 'cos.repos.say')))) +
      V(fig(`<ol class="cos-mags" data-rove>${rows}</ol>`, 'cos-listbox')) +
      B(note(esc(x.t('cos.repos.note')), 8))
    );
  },
  pipes: (x) => {
    const pct = x.s['delivery.successPct'] as number;
    const n = x.s['delivery.pipelines'] as number;
    const fixed = x.s['delivery.fixed'] ?? 0;
    const bad = Math.max(0, Math.min(1, (100 - pct) / 100));
    // Distance between the centres of two equal discs whose overlap is the share that failed.
    const R = 21;
    let lo = 0;
    let hi = 2 * R;
    for (let i = 0; i < 40; i++) {
      const d = (lo + hi) / 2;
      const area = (2 * R * R * Math.acos(d / (2 * R)) - (d / 2) * Math.sqrt(4 * R * R - d * d)) / (Math.PI * R * R);
      if (area > bad) lo = d;
      else hi = d;
    }
    const d = bad > 0 ? lo : 2 * R + 5;
    const [mx, my] = polar(52, 56, d, 52);
    let rays = '';
    for (let i = 0; i < 96; i++) {
      const [ax, ay] = polar(52, 56, R + 3, i * 3.75);
      const [bx, by] = polar(52, 56, R + (i % 4 === 0 ? 24 : i % 2 ? 9 : 15), i * 3.75);
      rays += line(ax, ay, bx, by, 'cos-ln hi');
    }
    const drawing = svg(
      '0 0 120 108',
      `<g class="cos-turn" style="--d:100s;transform-origin:52px 56px">${rays}</g>${circle(52, 56, R, 'cos-sun')}${circle(52, 56, R, 'cos-ln bold')}${circle(52, 56, R - 3, 'cos-ln faint')}` +
        `<g class="cos-moonin">${circle(mx, my, R, 'cos-knock')}${circle(mx, my, R, 'cos-ln bold')}` +
        `<path class="cos-tick" d="${Array.from({ length: 13 }, (_, i) => {
          const k = -R + 3 + i * 3;
          const h = Math.sqrt(Math.max(0, R * R - k * k)) - 0.6;
          return `M${f(mx - h)} ${f(my + k)}H${f(mx + h)}`;
        }).join('')}"/></g>`,
    );
    const items = [
      { mark: 'I', name: x.t('cos.pipes.total'), value: x.n(n), ...(viewFor(x, 'pipes') ? { key: 'pipes' } : {}) },
      ...(fixed ? [{ mark: 'II', name: x.t('cos.pipes.fixed'), value: x.n(fixed) }] : []),
    ];
    return (
      A(
        head(
          x,
          'pipes',
          `<span class="cos-lead" data-count="${Math.round(pct)}" data-suf=" %">${Math.round(pct)} %</span> ${esc(x.t('cos.pipes.say'))}`,
        ),
      ) +
      V(fig(drawing)) +
      B(
        `<div class="cos-side">${note(esc(x.t(bad > 0 ? 'cos.pipes.note' : 'cos.pipes.clear')), 5)}${legend(items)}</div>`,
      )
    );
  },
};
