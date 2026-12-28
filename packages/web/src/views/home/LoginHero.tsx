import { useEffect, useRef } from 'preact/hooks';
import { useApp } from '../../ctx';
import { useCountUp, reducedMotion } from '../../ui/hooks';
import type { TFn } from '@git-wrapped/core';

/** The visual of the login: a Wrapped phone with its screens in a loop, coloured ribbons and floating cards that follow the pointer softly. Purely decorative. */
export function LoginHero({ t, year, locale }: { t: TFn; year: string; locale: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [commits, cref] = useCountUp(1248, 1800);
  const [days, dref] = useCountUp(34, 1500);
  const nf = new Intl.NumberFormat(locale);

  // Soft parallax: the pointer sets two numbers, CSS does the moving. Off for reduced motion and for touch screens.
  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion() || matchMedia('(pointer:coarse)').matches) return;
    let raf = 0; let x = 0; let y = 0;
    const move = (e: PointerEvent) => {
      x = (e.clientX / window.innerWidth - 0.5) * 2; y = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; el.style.setProperty('--px', x.toFixed(3)); el.style.setProperty('--py', y.toFixed(3)); });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div class="login-stage" ref={root} aria-hidden="true">
      <div class="stage-ribbons"><i /><i /><i /><i /><i /></div>
      <div class="stage-layer l-far">
        <div class="stage-phone">
          <div class="sp-card k1"><small>{t('home.banner.eyebrow')}</small><b class="sp-year">{year}</b></div>
          <div class="sp-card k2"><small>{t('u.commitsWord')}</small><b>{nf.format(1248)}</b></div>
          <div class="sp-card k3"><small>{t('slide.archetype')}</small><b>{t('archetype.firefighter')}</b></div>
          <div class="sp-card k4"><small>{t('s.streak.days')}</small><b>34</b></div>
        </div>
      </div>
      <div class="stage-layer l-mid">
        <div class="float-chip c-a" ref={cref as never}><span class="eyebrow">{t('u.commitsWord')}</span><b class="stat-value">{nf.format(commits)}</b></div>
        <div class="float-chip c-b" ref={dref as never}><span class="eyebrow">{t('s.streak.days')}</span><b class="stat-value">{days}</b></div>
        <div class="float-chip c-c"><span class="eyebrow">{t('slide.badges')}</span><b class="dots"><i /><i /><i /><i /><i /></b></div>
      </div>
    </div>
  );
}
