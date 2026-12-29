import { useMemo } from 'preact/hooks';
import { useApp } from '../../ctx';
import { hrefs } from '../../route';
import { summarize } from '../../stats/aggregate';
import { Icon } from '../../ui/icons';
import type { PersonFile } from '../../types';
import { archetypeName } from '../../ui/labels';

/** The years of the person as a line of cards. Each one opens that year's Wrapped. */
export function Timeline({ file }: { file: PersonFile }) {
  const { t, locale } = useApp();
  const years = useMemo(() => summarize(file), [file]);
  const nf = new Intl.NumberFormat(locale);
  return (
    <ol class="timeline" aria-label={t('journey.timeline')}>
      {years.map((y, i) => (
        <li key={y.key}>
          <a class={`year-card${y.key === file.current ? ' is-current' : ''}`} href={hrefs.wrapped(y.key)} data-tone={[7, 1, 3, 2, 4, 5][i % 6]} style={{ '--i': i }}>
            <b class="year">{y.year}</b>
            {archetypeName(t, locale, file.bundles[y.key] as never) && <span class="arch"><Icon name="sparkle" size={13} /> {archetypeName(t, locale, file.bundles[y.key] as never)}</span>}
            <dl>
              <dt>{t('slide.commits')}</dt><dd>{nf.format(y.commits)}</dd>
              <dt>{t('slide.lines')}</dt><dd>+{nf.format(y.additions)}</dd>
              <dt>{t('slide.badges')}</dt><dd>{y.badges}</dd>
            </dl>
            <span class="muted small">{t('journey.open')} <Icon name="next" size={12} /></span>
          </a>
        </li>
      ))}
    </ol>
  );
}
