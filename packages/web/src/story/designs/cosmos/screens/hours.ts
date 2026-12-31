/** The hours: the arc of the sun and the moon. */
import type { DesignModule } from '../../designs.types';
import { esc } from '../../../shared/util';
import { A, V, B, chronoKind } from '../../../screens/parts';
import { fig, head, legend, note, star, svg } from '../art/kit';
import { sunPath, phase } from '../art/hours';

export const hoursScreens: Pick<DesignModule['screens'], 'clock' | 'chrono'> = {
  clock: (x) =>
    A(head(x, 'clock', `${esc(x.t('cos.clock.say'))} <em>${x.s['rhythm.peakHour']}:00</em>`)) +
    V(fig(sunPath(x))) +
    B(
      `<p class="cos-key cos-in" style="--i:6"><span>${svg('-6 -6 12 12', star(0, 0, 5.4, 'cos-dot hi', 8, 0.45))}</span><span class="t">${esc(x.t('cos.clock.key'))}</span></p>` +
        note(esc(x.t('s.clock.night', { v: x.d(x.s['rhythm.nightPct']) })), 7),
    ),
  chrono: (x) => {
    const kind = chronoKind(x.s);
    const score = x.s['rhythm.nightPct'] - x.s['rhythm.dawnPct'];
    const angle = Math.max(-80, Math.min(80, Math.round(score * 2.4)));
    const pct = Math.round(((angle + 90) / 180) * 100);
    const share = pct >= 50 ? x.t('s.chrono.owlPct', { v: pct }) : x.t('s.chrono.larkPct', { v: 100 - pct });
    const times = [
      ['I', x.t('s.chrono.earliest'), x.s['rhythm.earliest']],
      ['II', x.t('s.chrono.latest'), x.s['rhythm.latest']],
    ].filter((r) => r[2]) as string[][];
    return (
      A(head(x, 'chrono', esc(x.t('cos.chrono.' + kind)))) +
      V(fig(`<div class="cos-moonbox" data-replay aria-label="${esc(share)}">${phase(pct)}</div>`)) +
      B(
        `<p class="cos-share cos-in" style="--i:5">${esc(share)}</p>` +
          (times.length
            ? legend(times.map(([mark, name, value]) => ({ mark: mark!, name: name!, value: esc(value!) })))
            : ''),
      )
    );
  },
};
