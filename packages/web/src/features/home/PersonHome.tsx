import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { WrappedBundle } from '@git-wrapped/core';
import { useApp } from '../../app/ctx';
import { HomeSkeleton, rememberYears } from '../../app/PageSkeleton';
import { ChipGroup, EmptyState, LinkButton, Skeleton } from '../../ui/kit';
import { hrefs } from '../../app/route';
import { summarize } from '../../data/aggregate';
import { firstName } from '../../ui/labels';
import { MANY_YEARS, YearSelect } from '../../ui/YearSelect';
import { anyYearPublished, publishedYears, useYear } from '../../data/years';
import { CommitScene, monthlySeries } from '../../ui/CommitScene';
import { SummaryCards } from './SummaryCards';
import { Timeline } from './Timeline';
import { UpdateCard } from './UpdateCard';
import { NoticeCard } from './NoticeCard';
import { Welcome } from './Welcome';
import { WrappedBanner } from './WrappedBanner';

/** The cover after sign-in: a greeting over a scene of the years, the Wrapped banner, the chosen year in cards and the live update. */
export function PersonHome() {
  const { t, cfg, person, session } = useApp();
  const file = person.status === 'ready' ? person.file : null;
  const years = useMemo(() => (file ? publishedYears(file) : []), [file]);
  const [picked, setPicked] = useState<string | null>(null);
  const keys = years.map((y) => y.key);
  const key =
    picked && keys.includes(picked)
      ? picked
      : file && keys.includes(file.current)
        ? file.current
        : keys[keys.length - 1];
  const year = useYear(file, key);
  // While the file of another year arrives, the one on screen stays, so nothing jumps.
  const last = useRef<{ key: string; bundle: WrappedBundle } | null>(null);
  if (year.bundle) last.current = { key: key as string, bundle: year.bundle };
  const shown = year.bundle || year.loading ? last.current : null;
  const series = useMemo(() => (file ? monthlySeries(summarize(file)) : []), [file]);
  const name = file?.name ?? session.name;
  const usable = !!shown && shown.bundle.slides.length >= 2;
  useEffect(() => {
    if (file) rememberYears(years.length);
  }, [file, years.length]);

  if (person.status === 'loading') return <HomeSkeleton t={t} name={name} welcome={!anyYearPublished(cfg)} />;

  if (file && !years.length && !anyYearPublished(cfg))
    return (
      <div class="container page home">
        <Welcome />
      </div>
    );
  const next = file?.light?.next;
  return (
    <div class="container page home">
      <section class="hero-cover" aria-labelledby="home-h">
        <CommitScene data={series} />
        <div class="hero-copy">
          <p class="eyebrow">{person.status === 'ready' && person.live ? t('home.live') : t('home.eyebrow')}</p>
          <h1 id="home-h">{t('home.hello', { name: firstName(name) })}</h1>
          <p class="lede">{t(years.length > 1 ? 'home.lede' : 'home.ledeOne')}</p>
          {years.length > 1 &&
            (() => {
              const options = [...years].reverse().map((y) => ({ value: y.key, label: y.year }));
              return options.length > MANY_YEARS ? (
                <YearSelect label={t('home.years')} value={key as string} onChange={setPicked} options={options} />
              ) : (
                <ChipGroup label={t('home.years')} value={key as string} onChange={setPicked} options={options} />
              );
            })()}
        </div>
      </section>

      {year.loading && !shown && <Skeleton lines={4} />}
      {usable && <WrappedBanner bundleKey={shown.key} bundle={shown.bundle} />}
      {year.failed && (
        <EmptyState icon="alert" title={t('home.error.title')}>
          {t('home.error.text')}
        </EmptyState>
      )}
      {shown && !usable && (
        <EmptyState icon="info" title={t('home.empty.title')}>
          {t('home.empty.text')}
        </EmptyState>
      )}
      {file && !years.length && (
        <EmptyState icon="info" title={t('home.idle.title')}>
          {next ? t('home.idle.next', { year: next.year }) : t('home.idle.text')}
        </EmptyState>
      )}
      {(person.status === 'none' || person.status === 'denied' || person.status === 'error') && (
        <EmptyState icon={person.status === 'error' ? 'alert' : 'info'} title={t(`home.${person.status}.title`)}>
          {t(`home.${person.status}.text`)}
        </EmptyState>
      )}
      {usable && <SummaryCards bundle={shown.bundle} />}
      {file && years.length > 0 && (
        <section aria-labelledby="journey-h">
          <div class="section-head">
            <h2 id="journey-h" class="section-title">
              {t('journey.title')}
            </h2>
            <LinkButton variant="outline" size="sm" icon="chart" href={hrefs.journey}>
              {t('journey.explore')}
            </LinkButton>
          </div>
          <Timeline file={file} />
        </section>
      )}
      {/* Updating in the browser reads public data with an open site in view: an encrypted one has its own publication. */}
      {!cfg.encrypted && <UpdateCard />}
      <NoticeCard />
    </div>
  );
}
