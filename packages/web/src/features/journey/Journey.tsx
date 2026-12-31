import { useMemo, useState } from 'preact/hooks';
import { useApp } from '../../app/ctx';
import { hrefs } from '../../app/route';
import { asOfDay, summarize } from '../../data/aggregate';
import { CompareYears } from './components/Compare';
import { Explorer } from './components/Explorer';
import { EmptyState, LinkButton, Skeleton, Tabs, tabPanelProps } from '../../ui/kit';
import { anyYearPublished } from '../../data/years';
import { Timeline } from '../home/Timeline';
import { Welcome } from '../home/Welcome';

/** The journey: every year of the person explored in a grid of interactive charts, and two years laid over each other. */
export function Journey() {
  const { t, person, cfg } = useApp();
  const [tab, setTab] = useState<'trends' | 'compare'>('trends');
  const file = person.status === 'ready' ? person.file : null;
  // The day the data was read: the one of the build, or a later commit of an update made in the browser.
  const list = useMemo(() => (file ? summarize(file, asOfDay(file, cfg)) : []), [file, cfg]);
  const withData = list.filter((y) => y.commits > 0);
  // Comparing needs two years: with fewer there is no tab for it.
  const compared = cfg.comparePrevious !== false && withData.length > 1;
  if (person.status === 'loading')
    return (
      <div class="container page jx-page">
        <JourneySkeleton />
      </div>
    );
  // A file that could not be read (no connection, for one) is not a journey without years.
  if (person.status === 'error')
    return (
      <div class="container page jx-page">
        <EmptyState
          icon="alert"
          title={t('home.error.title')}
          actions={
            <LinkButton variant="primary" icon="back" href={hrefs.home}>
              {t('view.back')}
            </LinkButton>
          }
        >
          {t('home.error.text')}
        </EmptyState>
      </div>
    );
  if (file && !list.length && !anyYearPublished(cfg))
    return (
      <div class="container page jx-page">
        <Welcome />
      </div>
    );
  if (!file || !list.length)
    return (
      <div class="container page jx-page">
        <EmptyState
          icon="info"
          title={t('journey.empty.title')}
          actions={
            <LinkButton variant="primary" icon="back" href={hrefs.home}>
              {t('view.back')}
            </LinkButton>
          }
        >
          {t('journey.empty.text')}
        </EmptyState>
      </div>
    );
  const shown = compared ? tab : 'trends';
  return (
    <div class="container page journey jx-page">
      <header class="page-head">
        <LinkButton variant="outline" size="sm" icon="back" href={hrefs.home}>
          {t('view.back')}
        </LinkButton>
        <h1>{t('journey.title')}</h1>
        <p class="lede">{t('jx.lede')}</p>
      </header>
      {compared && (
        <Tabs
          label={t('journey.explore')}
          idPrefix="jr"
          value={shown}
          onSelect={setTab}
          items={[
            { id: 'trends', label: t('journey.tab.trends'), icon: 'chart' },
            { id: 'compare', label: t('journey.tab.compare'), icon: 'sliders' },
          ]}
        />
      )}
      <div {...(compared ? tabPanelProps('jr', shown) : {})} class="tab-panel jx-panel" key={shown}>
        {shown === 'trends' ? <Explorer list={list} bundles={file.bundles} /> : <CompareYears list={withData} />}
      </div>
      {shown === 'trends' && (
        <section aria-label={t('journey.timeline')} class="jx-years">
          <h2 class="section-title">{t('jx.years.open')}</h2>
          <Timeline file={file} />
        </section>
      )}
    </div>
  );
}

/** What shows while the data loads: the shape of the page, so nothing jumps when it arrives. */
export function JourneySkeleton() {
  return (
    <div class="jx-skel" role="status" aria-busy="true" aria-live="polite">
      <Skeleton lines={2} />
      <div class="jx-skel-kpis">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} class="placeholder" data-h="6rem" />
        ))}
      </div>
      <span class="placeholder" data-h="18rem" />
      <div class="jx-skel-two">
        <span class="placeholder" data-h="14rem" />
        <span class="placeholder" data-h="14rem" />
      </div>
    </div>
  );
}
