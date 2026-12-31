/** The chart of the year. */
import type { DesignModule } from '../../designs.types';
import type { Stats } from '@git-wrapped/core';
import { figureName } from '../../../shared/figures';
import { esc } from '../../../shared/util';
import {
  A,
  V,
  B,
  badgeName,
  badgeSize,
  dayLabel,
  label,
  lockedBadges,
  traits,
  archetypeArt,
  badgeArt,
} from '../../../screens/parts';
import type { EarnedBadge, LockedBadge } from '@git-wrapped/core';
import { CONSTELLATIONS } from '../art/constellations';
import { GREEK, circle, f, fig, head, line, note, polar, star, svg, text, ticks } from '../art/kit';
import { allSky, archetypeName } from '../art/chart';

export const chartScreens: Pick<DesignModule['screens'], 'growth' | 'badges' | 'print' | 'archetype' | 'share'> = {
  growth: (x) => {
    const g = x.s.growth as NonNullable<Stats['growth']>;
    const row = (id: string, name: string, a: number | null, b: number | null, unit: string, i: number) => {
      if (a === null || b === null) return '';
      const max = Math.max(a, b, 1);
      const delta = a ? Math.round(((b - a) / a) * 100) : 0;
      const same = a === b || (!!a && !delta);
      const change = same
        ? x.t('jx.same')
        : `${b > a ? '+' : '−'}${a ? `${x.n(Math.abs(delta))} %` : `${x.d(b)}${unit}`}`;
      const pa = (a / max) * 100;
      const pb = (b / max) * 100;
      return (
        `<li class="cos-in" style="--i:${i}"><button type="button" data-d="growth:${id}" aria-label="${esc(name)}">` +
        `<span class="h"><span class="n">${esc(name)}</span>` +
        `<span class="v">${esc(change)}</span></span><span class="cos-scale">` +
        `<span class="cos-rule"></span><span class="cos-move" style="left:${f(Math.min(pa, pb))}%;width:${f(Math.abs(pb - pa))}%"></span>` +
        `<span class="cos-mag cos-was" style="left:${f(pa)}%">${svg('-12 -12 24 24', circle(0, 0, 7, 'cos-knock') + circle(0, 0, 7, 'cos-ln bold'))}</span>` +
        `<span class="cos-mag cos-now" style="left:${f(pb)}%">${svg('-12 -12 24 24', star(0, 0, 11, 'cos-dot hi', 8, 0.42))}</span></span>` +
        `<span class="f"><span>${x.n(a)}${esc(unit)}</span><span aria-hidden="true">→</span>` +
        `<b>${x.n(b)}${esc(unit)}</b></span></button></li>`
      );
    };
    const names = [x.t(g.until ? 's.growth.p1' : 's.growth.h1'), x.t(g.until ? 's.growth.p2' : 's.growth.h2')];
    return (
      A(head(x, 'growth', esc(x.t('cos.growth.say')))) +
      V(
        fig(
          `<ul class="cos-mags moves" data-rove>${row('commits', x.t('s.growth.commits'), g.first.commits, g.second.commits, '', 1)}` +
            `${row('review', x.t('s.growth.review'), g.first.avgFirstReviewHours, g.second.avgFirstReviewHours, ' h', 2)}` +
            `${row('langs', x.t('s.growth.langs'), g.first.langCount, g.second.langCount, '', 3)}</ul>`,
          'cos-listbox',
        ),
      ) +
      B(
        `<div class="cos-side"><p class="cos-key cos-in" style="--i:5">` +
          `<span>${svg('-6 -6 12 12', circle(0, 0, 3.8, 'cos-ln bold'))}</span>` +
          `<span class="t">${esc(names[0]!)}</span><span>${svg('-6 -6 12 12', star(0, 0, 5.8, 'cos-dot hi', 8, 0.42))}</span>` +
          `<span class="t">${esc(names[1]!)}</span></p>${g.until ? note(esc(x.t('s.growth.running', { date: dayLabel(x.locale, g.until) })), 6, 'small') : ''}</div>`,
      )
    );
  },
  badges: (x) => {
    const earned = x.b.profile.badges;
    const locked = lockedBadges(x);
    const count = earned.length + locked.length;
    const coin = (e: EarnedBadge | LockedBadge, name: string, i: number, lock: boolean) => {
      const m = badgeArt(x, e, name, lock);
      const ring = svg(
        '-20 -20 40 40',
        lock
          ? circle(0, 0, 18, 'cos-ln dash')
          : circle(0, 0, 19, 'cos-ln bold') + circle(0, 0, 15.4, 'cos-ln') + ticks(0, 0, 15.4, 36, 1.8, 0),
      );
      // A shape of its own sits inside the graduated ring.
      const mark = m.cls.includes(' mdl') ? `<span class="cos-mark${m.cls}"${m.attr}>${m.inner}</span>` : m.inner;
      return (
        `<button type="button" class="cos-medal${lock ? ' lock' : ''}" style="--i:${i}" data-d="badge:${esc(e.id)}" title="${esc(name)}">` +
        `<span class="d${m.cls.includes(' mdl') ? '' : m.cls}"${m.cls.includes(' mdl') ? '' : m.attr}>${ring}${mark}</span><span class="n">${esc(name)}</span></button>`
      );
    };
    const cells = [
      ...earned.map((e, i) => coin(e, label(x, 'badge.' + e.id, e.id), i, false)),
      ...locked.map((e, i) => coin(e, badgeName(x, e), earned.length + i, true)),
    ];
    const say =
      earned.length === 0
        ? x.t('cos.badges.none')
        : earned.length === 1
          ? x.t('cos.badges.one')
          : x.t('cos.badges.many', { n: earned.length });
    return (
      A(head(x, 'badges', esc(say))) +
      V(
        fig(
          `<div class="cos-medals" data-rove data-size="${badgeSize(count)}">${cells.join('')}</div>`,
          'cos-medalbox',
        ),
      ) +
      B(note(esc(locked.length ? x.t('s.badges.grey') : x.t('s.badges.all')), 8))
    );
  },
  print: (x) => {
    const n = x.s['volume.commits'];
    return (
      A(head(x, 'print', esc(n === 1 ? x.t('cos.print.say1') : x.t('cos.print.say', { n: x.n(n) })))) +
      V(fig(allSky(x, true) + allSky(x, false), 'cos-skybox')) +
      B(note(esc(x.t('cos.print.foot')), 7, 'small'))
    );
  },
  archetype: (x) => {
    const a = x.b.profile.archetype as NonNullable<typeof x.b.profile.archetype>;
    const { name, mod } = archetypeName(x);
    const c = CONSTELLATIONS[figureName(a.id, a.emblem)]!;
    const at = (i: number) => [30 + c.stars[i]![0] * 1.4, 30 + c.stars[i]![1] * 1.4] as const;
    const lines = c.lines
      .map(([p, q], i) => {
        const [ax, ay] = at(p);
        const [bx, by] = at(q);
        return line(ax, ay, bx, by, 'cos-ln bold cos-draw', ` style="--i:${i};transform-origin:${f(ax)}px ${f(ay)}px"`);
      })
      .join('');
    const stars = c.stars
      .map(([, , mag], i) => {
        const [px, py] = at(i);
        const r = [0, 8.4, 6, 4.2, 3][mag]!;
        return (
          `<g class="cos-pop" style="--i:${i};transform-origin:${f(px)}px ${f(py)}px">${circle(px, py, r * 0.75, 'cos-knock')}` +
          `${star(px, py, r, mag === 1 ? 'cos-dot hi' : 'cos-dot', mag <= 2 ? 8 : 4, mag <= 2 ? 0.4 : 0.34)}` +
          `${mag <= 2 ? text(px + r * 0.9 + 1.6, py - r * 0.5, GREEK[i % GREEK.length]!, 'cos-gk') : ''}</g>`
        );
      })
      .join('');
    let grid =
      circle(100, 100, 97, 'cos-ln bold') +
      circle(100, 100, 92, 'cos-ln') +
      ticks(100, 100, 92, 72, 2.5, 6) +
      circle(100, 100, 62, 'cos-ln faint') +
      circle(100, 100, 32, 'cos-ln faint');
    for (let i = 0; i < 8; i++) {
      const [ax, ay] = polar(100, 100, 32, i * 45 + 22.5);
      const [bx, by] = polar(100, 100, 92, i * 45 + 22.5);
      grid += line(ax, ay, bx, by, 'cos-ln faint');
    }
    const chart =
      `<button type="button" class="fig" aria-label="${esc(name)}">${svg('0 0 200 200', `<g class="cos-turn" style="--d:140s">${grid}</g>`, 'cos-field')}` +
      `<span class="cos-art${a.image ? ' picture' : ''}">${archetypeArt(x, name)}</span>${a.image ? '' : svg('0 0 200 200', `${lines}${stars}`, 'cos-const')}</button>`;
    const rows = traits(x.s)
      .map(
        ([id, v], i) =>
          `<li class="cos-in" style="--i:${i + 4}"><button type="button" data-d="trait:${id}">` +
          `<span class="n">${esc(x.t('trait.' + id))}</span><span class="m">${Array.from({ length: 5 }, (_, k) => svg('-6 -6 12 12', k < Math.round(v / 20) ? star(0, 0, 5.6, 'cos-dot hi', 4, 0.36) : circle(0, 0, 1.2, 'cos-dot'))).join('')}</span><span class="v">${v}</span></button></li>`,
      )
      .join('');
    return (
      A(head(x, 'archetype', `${esc(name)}`, mod ? `<p class="cos-mod">${esc(mod)}</p>` : '')) +
      V(fig(chart)) +
      B(`<ul class="cos-traits" data-rove>${rows}</ul>`)
    );
  },
  share: (x) => {
    const { name, mod } = archetypeName(x);
    const full = [name, mod].filter(Boolean).join(' ');
    const ring = `${x.t('cos.share.seal')} · ${x.b.period.label} · `.toUpperCase().repeat(2);
    let burst = '';
    for (let i = 0; i < 48; i++) {
      const [ax, ay] = polar(100, 100, i % 2 ? 62 : 58, i * 7.5);
      const [bx, by] = polar(100, 100, i % 2 ? 68 : 72, i * 7.5);
      burst += line(ax, ay, bx, by, 'cos-ln hi');
    }
    const seal = svg(
      '0 0 200 200',
      `<defs><path id="cos-seal" d="M100 100m-82 0a82 82 0 1 1 164 0a82 82 0 1 1 -164 0"/></defs><g class="cos-turn" style="--d:90s">${circle(100, 100, 97, 'cos-ln bold')}${circle(100, 100, 93, 'cos-ln')}${circle(100, 100, 76, 'cos-ln')}` +
        `<text class="cos-ring" textLength="508" lengthAdjust="spacing"><textPath href="#cos-seal">${esc(ring)}</textPath></text></g>${burst}${circle(100, 100, 52, 'cos-ln bold')}${circle(100, 100, 49, 'cos-ln faint')}${star(100, 70, 9, 'cos-dot hi', 8, 0.4)}` +
        `<text class="cos-mid" x="100" y="110" ${x.b.period.label.length > 4 ? 'textLength="84" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(x.b.period.label)}</text>${line(76, 120, 124, 120, 'cos-ln')}` +
        `${star(100, 133, 4, 'cos-dot', 4, 0.3)}${star(86, 130, 2.6, 'cos-dot', 4, 0.3)}` +
        `${star(114, 130, 2.6, 'cos-dot', 4, 0.3)}`,
      'cos-sealsvg',
    );
    const entry = (mark: string, k: string, v: string, i: number, cls = '') =>
      `<li class="cos-in ${cls}" style="--i:${i}"><span class="m">${mark}</span><span class="n">${esc(x.t(k))}</span><span class="v">${v}</span></li>`;
    return (
      A(head(x, 'share', esc(x.t('cos.share.say')), `<p class="cos-mod">${esc(x.name)}</p>`)) +
      V(fig(seal)) +
      B(
        `<ol class="cos-colophon">${entry('I', 's.share.commits', x.n(x.s['volume.commits']), 3)}${entry('II', 's.share.days', x.n(x.s['volume.activeDays']), 4)}${full ? entry('III', 'cos.share.arch', esc(full), 5, 'wide') : ''}</ol>`,
      )
    );
  },
};
