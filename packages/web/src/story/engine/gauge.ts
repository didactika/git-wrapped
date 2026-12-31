import type { TFn } from '@git-wrapped/core';

/** The draggable needle of the chronotype, if the stage has one. */
export function attachGauge(stage: HTMLElement, t: TFn): void {
  const gauge = stage.querySelector<SVGSVGElement>('.gauge');
  if (!gauge) return;
  const nd = gauge.querySelector<SVGGElement>('.needle')!;
  const ro = stage.querySelector<HTMLElement>('.ro')!;
  const home = Number(nd.dataset.angle);
  let down = false;
  const label = (a: number) => {
    const p = Math.round(((a + 90) / 180) * 100);
    ro.textContent = p >= 50 ? t('s.chrono.owlPct', { v: p }) : t('s.chrono.larkPct', { v: 100 - p });
  };
  const ang = (e: PointerEvent) => {
    const r = gauge.getBoundingClientRect();
    return Math.max(
      -90,
      Math.min(
        90,
        (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + (r.height * 100) / 118))) * 180) /
          Math.PI,
      ),
    );
  };
  const set = (a: number, spring: boolean) => {
    nd.style.animation = 'none';
    nd.style.transition = spring ? 'transform .9s cubic-bezier(.3,1.5,.4,1)' : 'none';
    nd.style.transform = `rotate(${a}deg)`;
    label(a);
  };
  gauge.addEventListener('pointerdown', (e) => {
    down = true;
    gauge.setPointerCapture(e.pointerId);
    set(ang(e), false);
  });
  gauge.addEventListener('pointermove', (e) => {
    if (down) set(ang(e), false);
  });
  const up = () => {
    if (down) {
      down = false;
      set(home, true);
    }
  };
  gauge.addEventListener('pointerup', up);
  gauge.addEventListener('pointercancel', up);
}
