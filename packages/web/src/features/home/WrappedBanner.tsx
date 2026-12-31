import type { WrappedBundle } from '@git-wrapped/core';
import { useApp } from '../../app/ctx';
import { lookData, lookOf, lookVars, lookYear } from '../../story/designs';
import { hrefs } from '../../app/route';
import { LinkButton } from '../../ui/kit';
import { archetypeName, bundleYear } from '../../ui/labels';
import { numberFmt } from '../admin/shared/format';

/** The banner that opens the Wrapped: the look of its year, the number and a looping preview of the first screens. */
export function WrappedBanner({ bundleKey, bundle }: { bundleKey: string; bundle: WrappedBundle }) {
  const { t, locale, cfg } = useApp();
  const nf = numberFmt(locale);
  const s = bundle.stats;
  const arch = archetypeName(t, locale, bundle);
  const langs = s['code.languages'] ?? [];
  const cards: { k: string; v: string; l: string }[] = [
    { k: 'c1', v: nf.format(s['volume.commits']), l: t('u.commitsWord') },
    ...(arch ? [{ k: 'c2', v: arch, l: t('s.archetype.you') }] : []),
    ...(s['streak.longest'] >= 2
      ? [{ k: 'c3', v: String(s['streak.longest']), l: t('s.streak.days') }]
      : langs[0]
        ? [{ k: 'c3', v: langs[0].name, l: t('slide.languages') }]
        : []),
  ];
  const look = lookOf(lookYear(bundle.period.end), cfg.designs);
  const data = Object.fromEntries(Object.entries(lookData(look)).map(([k, v]) => [`data-${k}`, v]));
  return (
    <section class="wrapped-banner" aria-labelledby="wb-h" style={lookVars(look)} {...data}>
      <div class="ybg" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      {look.meta.mark && (
        <svg class="wb-mark" viewBox="0 0 100 100" aria-hidden="true">
          <path d={look.meta.mark} />
        </svg>
      )}
      <div class="wb-copy">
        <h2 id="wb-h">
          <span class="wb-title">{t('home.banner.title')}</span>
          <span class="wb-year">
            <span class="year-mark">{bundleYear(bundle)}</span>
          </span>
        </h2>
        <p class="wb-lede">{t('home.banner.lede')}</p>
        <LinkButton variant="light" size="lg" icon="play" href={hrefs.wrapped(bundleKey)}>
          {t('home.banner.open')}
        </LinkButton>
      </div>
      <div class="wb-preview" aria-hidden="true">
        <div class="wb-phone">
          {cards.map((c, i) => (
            <div key={c.k} class={`wb-card ${c.k}`} style={{ '--n': i, '--of': cards.length }}>
              <small>{c.l}</small>
              <b style={{ '--len': c.v.length }}>{c.v}</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
