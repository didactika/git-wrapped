import type { WrappedBundle } from '@git-wrapped/core';
import { useApp } from '../../ctx';
import { hrefs } from '../../route';
import { LinkButton } from '../../ui/kit';
import { archetypeName, bundleYear } from '../../ui/labels';

/** The banner that opens the Wrapped: coloured ribbons, the year, and a looping preview of the first screens. */
export function WrappedBanner({ bundleKey, bundle }: { bundleKey: string; bundle: WrappedBundle }) {
  const { t, locale } = useApp();
  const nf = new Intl.NumberFormat(locale);
  const s = bundle.stats;
  const arch = archetypeName(t, locale, bundle);
  const langs = s['code.languages'] ?? [];
  const cards: { k: string; v: string; l: string }[] = [
    { k: 'c1', v: nf.format(s['volume.commits']), l: t('u.commitsWord') },
    ...(arch ? [{ k: 'c2', v: arch, l: t('s.archetype.you') }] : []),
    ...(s['streak.longest'] >= 2 ? [{ k: 'c3', v: String(s['streak.longest']), l: t('s.streak.days') }] : langs[0] ? [{ k: 'c3', v: langs[0].name, l: t('slide.languages') }] : []),
  ];
  return (
    <section class="wrapped-banner" aria-labelledby="wb-h">
      <div class="ribbons" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <div class="wb-copy">
        <p class="eyebrow">{t('home.banner.eyebrow')}</p>
        <h2 id="wb-h"><span class="wb-title">{t('home.banner.title')}</span><span class="wb-year">{bundleYear(bundle)}</span></h2>
        <p class="wb-lede">{t('home.banner.lede', { n: bundle.slides.length })}</p>
        <LinkButton variant="light" size="lg" icon="play" href={hrefs.wrapped(bundleKey)}>{t('home.banner.open')}</LinkButton>
      </div>
      <div class="wb-preview" aria-hidden="true">
        <div class="wb-phone">
          {cards.map((c, i) => (
            <div key={c.k} class={`wb-card ${c.k}`} style={{ '--n': i, '--of': cards.length }}>
              <small>{c.l}</small><b style={{ '--len': c.v.length }}>{c.v}</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
