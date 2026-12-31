import type { TFn } from '@git-wrapped/core';
import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { BrandMark } from '../ui/Brand';
import { Icon } from '../ui/icons';
import { MANY_YEARS } from '../ui/YearSelect';
import { firstName } from '../ui/labels';

/*
 * What is on screen while somebody signs in and their first page arrives. It is the page itself, with the same boxes and
 * classes and the texts already known, and a shimmer where a figure is still to come, so that nothing moves when it does.
 */

const YEARS = 'gw:years';
/** How many years the last home of this browser had, so that the next skeleton has the year picker or not. */
export const rememberYears = (n: number): void => {
  try {
    localStorage.setItem(YEARS, String(n));
  } catch {
    /* not remembered */
  }
};
const recalledYears = (): number => {
  try {
    return Math.max(1, Number(localStorage.getItem(YEARS)) || 1);
  } catch {
    return 1;
  }
};

/*
 * How tall the rows of a page came out (the notices, "your Wrapped", the figures...), remembered for this window width: they
 * depend on the data, so the next skeleton takes them from the last visit instead of guessing.
 */
type Kind = 'home' | 'admin';
type Shape = Record<string, [width: number, height: number]>;
const BOXES: Record<Kind, Record<string, string>> = {
  home: {
    banner: '.banner',
    hero: '.home > .hero-cover',
    wrapped: '.home > .wrapped-banner',
    figures: '.home .summary-grid',
    head: '.home .section-head',
    timeline: '.home .timeline',
  },
  admin: {
    banner: '.banner',
    bar: '.adm-bar',
    head: '.adm-head',
    sync: '.adm-head-actions > :nth-child(1)',
    add: '.adm-head-actions > :nth-child(2)',
    period: '.adm-head-actions > :nth-child(3)',
    notes: '.adm-stack > .notes',
    mine: '.adm-stack > .mine',
    range: '.adm-stack > .range-bar',
    kpis: '.adm-stack > .kpis',
    text: '.adm-head-text',
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`kpi${n}`, `.adm-stack > .kpis > :nth-child(${n})`])),
  },
};
/** What says that the page of each kind has arrived. */
const ARRIVED: Record<Kind, string> = { home: '.home button.summary-tile', admin: '.adm-stack button.chip' };

const recalled = (kind: Kind): Shape => {
  try {
    const saved = JSON.parse(localStorage.getItem(`gw:shape:${kind}`) ?? 'null') as { at: number; boxes: Shape } | null;
    return saved && saved.at === window.innerWidth ? saved.boxes : {};
  } catch {
    return {};
  }
};
const save = (kind: Kind): void => {
  const boxes: Shape = {};
  for (const [key, selector] of Object.entries(BOXES[kind])) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) boxes[key] = [el.offsetWidth, el.offsetHeight];
  }
  try {
    localStorage.setItem(`gw:shape:${kind}`, JSON.stringify({ at: window.innerWidth, boxes }));
  } catch {
    /* not remembered */
  }
};
const waiting: Partial<Record<Kind, number>> = {};
/** When a skeleton leaves, waits for the page it stood for and takes its measures once it has settled. */
function useRemember(kind: Kind): void {
  useEffect(
    () => () => {
      let tries = 0;
      const look = (): void => {
        if (document.querySelector(ARRIVED[kind])) waiting[kind] = window.setTimeout(() => save(kind), 800);
        else if (++tries < 60) waiting[kind] = window.setTimeout(look, 500);
      };
      window.clearTimeout(waiting[kind]);
      waiting[kind] = window.setTimeout(look, 100);
    },
    [],
  );
}
const tall = (shape: Shape, key: string) =>
  shape[key] ? { height: `${shape[key][1]}px`, overflow: 'hidden' } : undefined;
const sized = (shape: Shape, key: string) =>
  shape[key] ? { width: `${shape[key][0]}px`, height: `${shape[key][1]}px` } : undefined;

const Ghost = ({
  children,
  class: c = '',
  style,
}: {
  children: ComponentChildren;
  class?: string;
  style?: Record<string, string>;
}) => (
  <span class={`ghost ${c}`} style={style}>
    {children}
  </span>
);
const Loading = ({ t, class: c, children }: { t: TFn; class: string; children: ComponentChildren }) => (
  <div class={c} role="status" aria-busy="true">
    <span class="sr">{t('adm.loading')}</span>
    <div class="ghosts" aria-hidden="true">
      {children}
    </div>
  </div>
);

export function TopSkeleton({ wide }: { wide: boolean }) {
  // The notice of a demonstration is only known with the configuration: the last page says whether there is one.
  const notice = recalled(wide ? 'admin' : 'home').banner;
  return (
    <>
      {notice && <div class="banner" aria-hidden="true" style={{ height: `${notice[1]}px` }} />}
      <header class="topbar" aria-hidden="true">
        <div class={`container topbar-in${wide ? ' is-wide' : ''}`}>
          <span class="brand">
            <span class="brand-mark">
              <BrandMark size={32} />
            </span>
          </span>
          <span class="topbar-gap" />
          <Ghost class="ghost-round">.</Ghost>
          <Ghost class="ghost-round">.</Ghost>
          <Ghost class="ghost-round">.</Ghost>
        </div>
      </header>
    </>
  );
}

export function HomeSkeleton({ t, name, welcome }: { t: TFn; name: string; welcome?: boolean }) {
  useRemember('home');
  const shape = recalled('home');
  const years = recalledYears();
  const tiles = [
    t('slide.commits'),
    t('home.sum.days'),
    t('s.streak.days'),
    t('home.sum.repos'),
    t('slide.languages'),
    t('slide.badges'),
  ];
  return (
    <Loading t={t} class="container page home">
      <section class={`hero-cover${welcome ? ' welcome' : ''}`} style={tall(shape, 'hero')}>
        {!welcome && <div class="scene" />}
        <div class="hero-copy">
          <p class="eyebrow">{t('home.eyebrow')}</p>
          <h1>{t('home.hello', { name: firstName(name) })}</h1>
          <p class="lede">{t(years > 1 ? 'home.lede' : 'home.ledeOne')}</p>
          {years > MANY_YEARS && <Ghost class="form-select year-select">0000</Ghost>}
          {years > 1 && years <= MANY_YEARS && (
            <div class="chips">
              {Array.from({ length: years }, (_, i) => (
                <Ghost class="chip" key={i}>
                  0000
                </Ghost>
              ))}
            </div>
          )}
        </div>
      </section>
      {!welcome && (
        <>
          <section class="wrapped-banner is-ghost" style={tall(shape, 'wrapped')}>
            <div class="wb-copy">
              <h2>
                <span class="wb-title">{t('home.banner.title')}</span>
                <span class="wb-year">
                  <Ghost class="year-mark">0000</Ghost>
                </span>
              </h2>
              <p class="wb-lede">{t('home.banner.lede')}</p>
              <Ghost class="btn btn-lg">
                <Icon name="play" />
                {t('home.banner.open')}
              </Ghost>
            </div>
            <div class="wb-preview">
              <div class="wb-phone" />
            </div>
          </section>
          <section>
            <h2 class="section-title">{t('home.sum.title')}</h2>
            <div class="summary-grid" style={tall(shape, 'figures')}>
              {tiles.map((label) => (
                <div class="summary-tile" key={label}>
                  <span class="summary-icon" />
                  <b class="stat-value">
                    <Ghost>000</Ghost>
                  </b>
                  <span class="eyebrow">{label}</span>
                </div>
              ))}
            </div>
          </section>
          <section>
            <div class="section-head" style={tall(shape, 'head')}>
              <h2 class="section-title">{t('journey.title')}</h2>
              <Ghost class="btn btn-sm">
                <Icon name="chart" />
                {t('journey.explore')}
              </Ghost>
            </div>
            <ol class="timeline" style={tall(shape, 'timeline')}>
              {Array.from({ length: Math.min(years, 6) }, (_, i) => (
                <li key={i}>
                  <div class="year-card">
                    <b class="year">
                      <Ghost>0000</Ghost>
                    </b>
                    <span class="arch">
                      <Ghost>0000000</Ghost>
                    </span>
                    <dl>
                      <dt>{t('slide.commits')}</dt>
                      <dd>
                        <Ghost>000</Ghost>
                      </dd>
                      <dt>{t('slide.lines')}</dt>
                      <dd>
                        <Ghost>000</Ghost>
                      </dd>
                      <dt>{t('slide.badges')}</dt>
                      <dd>
                        <Ghost>00</Ghost>
                      </dd>
                    </dl>
                    <span class="muted small">{t('journey.open')}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </Loading>
  );
}

/** The row of figures of the dashboard while the summary arrives. */
export function KpisSkeleton({ t }: { t: TFn }) {
  useRemember('admin');
  const shape = recalled('admin');
  return (
    <div class="kpis" aria-hidden="true" style={tall(shape, 'kpis')}>
      {['people', 'commits', 'prs', 'reviews', 'repos', 'sync'].map((k, i) => (
        <div class="kpi" key={k} style={tall(shape, `kpi${i + 1}`)}>
          <span class="eyebrow">{t(`adm.kpi.${k}`)}</span>
          <b class="kpi-value">
            <Ghost>000</Ghost>
          </b>
          <span class="kpi-foot">
            <Ghost>000000000000</Ghost>
          </span>
          <span class="kpi-foot">
            <Ghost>00000000</Ghost>
          </span>
        </div>
      ))}
    </div>
  );
}

export function AdminSkeleton({
  t,
  name,
  title,
  period,
  people,
}: {
  t: TFn;
  name: string;
  title: string;
  period: string;
  people: number;
}) {
  useRemember('admin');
  const shape = recalled('admin');
  let collapsed = false;
  try {
    collapsed = localStorage.getItem('gw:admin-nav') === 'collapsed';
  } catch {
    /* the menu starts open */
  }
  return (
    <div class={`adm${collapsed ? ' is-collapsed' : ''}`} role="status" aria-busy="true">
      <span class="sr">{t('adm.loading')}</span>
      <div class="snav" aria-hidden="true" />
      <div class="adm-main" aria-hidden="true">
        <div class="adm-bar" style={tall(shape, 'bar')} />
        <div class="adm-page">
          <div class="adm-stack">
            <header class="adm-head" style={tall(shape, 'head')}>
              <div class="adm-head-text" style={shape.text && { width: `${shape.text[0]}px` }}>
                <p class="eyebrow">{title}</p>
                <h1>{t('adm.dash.hello', { name: firstName(name) })}</h1>
                <p class="lede">
                  <Ghost>{t('adm.dash.lede', { period, people, n: people })}</Ghost>
                </p>
              </div>
              <div class="adm-head-actions">
                <Ghost class="btn" style={sized(shape, 'sync')}>
                  <Icon name="refresh" />
                  {t('adm.qa.sync')}
                </Ghost>
                <Ghost class="btn" style={sized(shape, 'add')}>
                  <Icon name="plus" />
                  {t('adm.qa.addPerson')}
                </Ghost>
                <Ghost class="btn" style={sized(shape, 'period')}>
                  <Icon name="calendar" />
                  {t('adm.qa.period')}
                </Ghost>
              </div>
            </header>
            {shape.notes && (
              <section class="notes">
                <Ghost style={tall(shape, 'notes')}>.</Ghost>
              </section>
            )}
            {shape.mine && (
              <section class="mine" style={tall(shape, 'mine')}>
                <Ghost class="mine-badge">.</Ghost>
                <div class="mine-text">
                  <Ghost>000000000000000000</Ghost>
                </div>
              </section>
            )}
            {shape.range && (
              <div class="range-bar" style={tall(shape, 'range')}>
                <Ghost class="chip">000000000000</Ghost>
              </div>
            )}
            <KpisSkeleton t={t} />
          </div>
        </div>
      </div>
    </div>
  );
}
