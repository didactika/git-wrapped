import type { WrappedBundle } from '@git-wrapped/core';
import { numberFmt } from '../admin/format';
import { useApp } from '../../ctx';
import { useCountUp } from '../../ui/hooks';
import { Icon, type IconName } from '../../ui/icons';

/** One accent per kind of figure, so the cards are not all blue. */
const TONES = [7, 6, 2, 3, 1, 4];

function Tile({ icon, label, value, suffix = '', index, tone }: { icon: IconName; label: string; value: number; suffix?: string; index: number; tone: number }) {
  const { locale } = useApp();
  const [v, ref] = useCountUp(value);
  return (
    <div class="summary-tile" data-tone={tone} style={{ '--i': index }} ref={ref as never}>
      <span class="summary-icon"><Icon name={icon} size={20} /></span>
      <b class="stat-value">{numberFmt(locale).format(v)}{suffix}</b>
      <span class="eyebrow">{label}</span>
    </div>
  );
}

/** The year in a few animated cards. */
export function SummaryCards({ bundle }: { bundle: WrappedBundle }) {
  const { t } = useApp();
  const s = bundle.stats;
  const tiles: { icon: IconName; label: string; value: number; suffix?: string }[] = [
    { icon: 'code', label: t('slide.commits'), value: s['volume.commits'] },
    { icon: 'calendar', label: t('home.sum.days'), value: s['volume.activeDays'] },
    { icon: 'flame', label: t('s.streak.days'), value: s['streak.longest'] },
    { icon: 'globe', label: t('home.sum.repos'), value: s['volume.repos'] },
    { icon: 'sparkle', label: t('slide.languages'), value: s['code.langCount'] },
    { icon: 'award', label: t('slide.badges'), value: bundle.profile.badges.length },
  ];
  return (
    <section aria-label={t('home.sum.title')}>
      <h2 class="section-title">{t('home.sum.title')}</h2>
      <div class="summary-grid">{tiles.map((x, i) => <Tile key={x.label} {...x} index={i} tone={TONES[i % TONES.length] as number} />)}</div>
    </section>
  );
}
