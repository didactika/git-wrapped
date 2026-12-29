import { useMemo, useState } from 'preact/hooks';
import type { WrappedBundle } from '@git-wrapped/core';
import { useApp } from '../ctx';
import { ChipGroup, EmptyState, LinkButton, Skeleton } from '../ui/kit';
import { hrefs } from '../route';
import { bundleYear, sortedKeys } from '../ui/labels';
import { CommitScene, monthlySeries } from './home/CommitScene';
import { SummaryCards } from './home/SummaryCards';
import { Timeline } from './home/Timeline';
import { UpdateCard } from './home/UpdateCard';
import { NoticeCard } from './home/NoticeCard';
import { WrappedBanner } from './home/WrappedBanner';

const firstName = (n: string) => n.replace(/\(.*?\)/g, '').trim().split(/\s+/)[0] ?? n;

/** The cover after sign-in: a greeting over a scene of the year, the Wrapped banner, the year in cards and the live update. */
export function PersonHome() {
  const { t, cfg, person, session } = useApp();
  const file = person.status === 'ready' ? person.file : null;
  const keys = useMemo(() => (file ? sortedKeys(file.bundles) : []), [file]);
  const [picked, setPicked] = useState<string | null>(null);
  const key = picked && keys.includes(picked) ? picked : (file && keys.includes(file.current) ? file.current : keys[keys.length - 1] ?? null);
  const bundle = file && key ? (file.bundles[key] as WrappedBundle) : null;
  const series = useMemo(() => (file ? monthlySeries(Object.values(file.bundles)) : []), [file]);
  const name = file?.name ?? session.name;
  const usable = !!bundle && bundle.slides.length >= 2;

  return (
    <div class="container page home">
      <section class="hero-cover" aria-labelledby="home-h">
        <CommitScene data={series} />
        <div class="hero-copy">
          <p class="eyebrow">{person.status === 'ready' && person.live ? t('home.live') : t('home.eyebrow')}</p>
          <h1 id="home-h">{t('home.hello', { name: firstName(name) })}</h1>
          <p class="lede">{t('home.lede')}</p>
          {keys.length > 1 && <ChipGroup label={t('home.years')} value={key as string} onChange={setPicked} options={keys.map((k) => ({ value: k, label: bundleYear(file!.bundles[k] as WrappedBundle) }))} />}
        </div>
      </section>

      {person.status === 'loading' && <Skeleton lines={4} />}
      {usable && <WrappedBanner bundleKey={key as string} bundle={bundle as WrappedBundle} />}
      {person.status === 'ready' && !usable && <EmptyState icon="info" title={t('home.empty.title')}>{t('home.empty.text')}</EmptyState>}
      {(person.status === 'none' || person.status === 'denied' || person.status === 'error') && (
        <EmptyState icon={person.status === 'error' ? 'alert' : 'info'} title={t(`home.${person.status}.title`)}>{t(`home.${person.status}.text`)}</EmptyState>
      )}
      {usable && <SummaryCards bundle={bundle as WrappedBundle} />}
      {file && keys.length > 0 && (
        <section aria-labelledby="journey-h">
          <div class="section-head"><h2 id="journey-h" class="section-title">{t('journey.title')}</h2><LinkButton variant="outline" size="sm" icon="chart" href={hrefs.journey}>{t('journey.explore')}</LinkButton></div>
          <Timeline file={file} />
        </section>
      )}
      {/* Updating in the browser reads public data with an open site in view: an encrypted one has its own publication. */}
      {person.status !== 'loading' && !cfg.encrypted && <UpdateCard />}
      <NoticeCard />
    </div>
  );
}
