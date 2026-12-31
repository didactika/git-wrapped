import { useEffect, useRef, useState } from 'preact/hooks';
import type { TFn } from '@git-wrapped/core';
import { Icon } from '../../ui/icons';
import { reducedMotion, useCountUp, useCountWhen, useTicker } from '../../ui/hooks';

const COMMITS = 1248;
const STREAK = 34;
// A fixed pattern, so the picture is the same on every visit (and in every screenshot).
const BARS = [38, 52, 44, 66, 58, 80, 72, 92, 64, 78, 56, 70];
const HEAT = Array.from({ length: 7 * 12 }, (_, i) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  const r = x - Math.floor(x);
  return r < 0.28 ? 0 : r < 0.5 ? 1 : r < 0.72 ? 2 : r < 0.9 ? 3 : 4;
});
const LANGS: [string, number, number][] = [
  ['TypeScript', 62, 1],
  ['Python', 24, 2],
  ['Go', 14, 3],
];
const CARDS = ['intro', 'commits', 'type', 'streak'] as const;

/** The protagonist of the login: a fan of Wrapped screens that takes turns to come to the front, with live numbers and floating cards around it.
 *  The pointer tilts it softly. Purely decorative, so it is hidden from assistive technology. */
export function LoginHero({ t, year, locale }: { t: TFn; year: string; locale: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(0);
  const nf = new Intl.NumberFormat(locale);
  const archetype = t('archetype.firefighter');

  // The screens take turns. Not while the tab is hidden, and never with reduced motion.
  useTicker(() => setFront((f) => (f + 1) % CARDS.length), 3600);

  // The cards' numbers run when their card arrives.
  const commits = useCountWhen(COMMITS, front === 1);
  const streak = useCountWhen(STREAK, front === 3, 1300);
  // The chips: the same figures, alive. After counting up, the commits tick on.
  const [base, bref] = useCountUp(COMMITS, 1800);
  const [extra, setExtra] = useState(0);
  const [pulse, setPulse] = useState(0);
  useTicker(() => {
    if (base === COMMITS) {
      setExtra((e) => e + 1 + (Math.random() > 0.7 ? 1 : 0));
      setPulse((p) => p + 1);
    }
  }, 2400);
  const [days, dref] = useCountUp(STREAK, 1500);

  // Soft parallax: the pointer sets two numbers, CSS does the moving. Off for reduced motion and touch screens.
  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion() || matchMedia('(pointer:coarse)').matches) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    const move = (e: PointerEvent) => {
      x = (e.clientX / window.innerWidth - 0.5) * 2;
      y = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.setProperty('--px', x.toFixed(3));
          el.style.setProperty('--py', y.toFixed(3));
        });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, []);

  const pos = (i: number) => (i - front + CARDS.length) % CARDS.length;
  return (
    <div class="deck-wrap" aria-hidden="true">
      <div class="deck" ref={root}>
        <i class="deck-ring r1" />
        <i class="deck-ring r2" />
        <i class="spark s1" />
        <i class="spark s2" />
        <i class="spark s3" />
        <i class="spark s4" />
        <i class="spark s5" />
        <div class="deck-cards">
          <div class="dcard k-intro" data-pos={pos(0)}>
            <i class="orb o1" />
            <i class="orb o2" />
            <small>{t('home.banner.eyebrow')}</small>
            <b class="d-year">{year}</b>
            <span class="d-tag">
              <Icon name="sparkle" size={14} />
              {t('login.headline')}
            </span>
          </div>
          <div class="dcard k-commits" data-pos={pos(1)}>
            <small>{t('u.commitsWord')}</small>
            <b class="d-big">{nf.format(commits)}</b>
            <div class="d-bars">
              {BARS.map((h, i) => (
                <i key={i} style={{ '--h': `${h}%`, '--i': i }} />
              ))}
            </div>
          </div>
          <div class="dcard k-type" data-pos={pos(2)}>
            <small>{t('slide.archetype')}</small>
            <span class="d-emblem">
              <Icon name="flame" size={30} />
            </span>
            <b class="d-word" style={{ '--len': archetype.length }}>
              {archetype}
            </b>
          </div>
          <div class="dcard k-streak" data-pos={pos(3)}>
            <small>{t('s.streak.days')}</small>
            <b class="d-big">{nf.format(streak)}</b>
            <div class="d-heat">
              {HEAT.map((l, i) => (
                <i key={i} style={{ '--l': l }} />
              ))}
            </div>
          </div>
        </div>
        <div class="dfloat f-a" ref={bref as never}>
          <span class="df-icon" data-tone="3">
            <Icon name="code" size={16} />
          </span>
          <span class="df-body">
            <span class="eyebrow">{t('u.commitsWord')}</span>
            <b key={pulse} class="stat-value df-tick">
              {nf.format(base + extra)}
            </b>
          </span>
        </div>
        <div class="dfloat f-b" ref={dref as never}>
          <span class="df-icon" data-tone="2">
            <Icon name="flame" size={16} />
          </span>
          <span class="df-body">
            <span class="eyebrow">{t('s.streak.days')}</span>
            <b class="stat-value">{days}</b>
          </span>
        </div>
        <div class="dfloat f-c">
          <span class="eyebrow">{t('slide.languages')}</span>
          <span class="df-langs">
            {LANGS.map(([n, p, k]) => (
              <span key={n} class="df-lang">
                <i style={{ '--p': `${p}%`, '--c': `var(--series-${k === 1 ? 1 : k === 2 ? 2 : 3})` }} />
                <em>{n}</em>
              </span>
            ))}
          </span>
        </div>
        <div class="dfloat f-d">
          <span class="eyebrow">{t('slide.badges')}</span>
          <span class="dots">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>
    </div>
  );
}
