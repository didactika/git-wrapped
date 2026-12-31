import { useMemo } from 'preact/hooks';
import { useApp } from '../../app/ctx';
import { lookData, lookOf, lookVars } from '../../story/designs';
import { hrefs } from '../../app/route';
import { summarize } from '../../data/aggregate';
import { Icon } from '../../ui/icons';
import type { PersonFile } from '../../data/site.types';
import { yearArchetype } from '../../ui/labels';
import { numberFmt } from '../admin/shared/format';

/** The years of the person as a line of cards, the newest first. Each one opens that year's Wrapped. */
export function Timeline({ file }: { file: PersonFile }) {
  const { t, locale, cfg } = useApp();
  const years = useMemo(() => summarize(file), [file]);
  const nf = numberFmt(locale);
  return (
    <ol class={`timeline${years.length > 5 ? ' is-more' : ''}`} aria-label={t('journey.timeline')}>
      {years
        .map((y, i) => ({ y, tone: [7, 1, 3, 2, 4, 5][i % 6] }))
        .reverse()
        .map(({ y, tone }, i) => {
          const arch = yearArchetype(t, locale, file.bundles, y);
          const look = lookOf(Number(y.year), cfg.designs);
          const data = Object.fromEntries(Object.entries(lookData(look)).map(([k, v]) => [`data-${k}`, v]));
          return (
            <li key={y.key}>
              <a
                class={`year-card${y.key === file.current ? ' is-current' : ''}`}
                href={hrefs.wrapped(y.key)}
                data-tone={tone}
                {...data}
                style={{ ...lookVars(look), '--i': Math.min(i, 6) }}
              >
                <span class="year-strip" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {look.meta.mark && (
                  <svg class="year-mark-shape" viewBox="0 0 100 100" aria-hidden="true">
                    <path d={look.meta.mark} />
                  </svg>
                )}
                <b class="year">{y.year}</b>
                {arch && (
                  <span class="arch">
                    <Icon name="sparkle" size={13} /> {arch}
                  </span>
                )}
                <dl>
                  <dt>{t('slide.commits')}</dt>
                  <dd>{nf.format(y.commits)}</dd>
                  <dt>{t('slide.lines')}</dt>
                  <dd>+{nf.format(y.additions)}</dd>
                  <dt>{t('slide.badges')}</dt>
                  <dd>{nf.format(y.badges)}</dd>
                </dl>
                <span class="muted small">
                  {t('journey.open')} <Icon name="next" size={12} />
                </span>
              </a>
            </li>
          );
        })}
    </ol>
  );
}
