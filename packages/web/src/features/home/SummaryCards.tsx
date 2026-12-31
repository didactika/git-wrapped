import type { WrappedBundle } from '@git-wrapped/core';
import { numberFmt } from '../admin/shared/format';
import { useApp } from '../../app/ctx';
import { useCountUp } from '../../ui/hooks';
import { Icon, type IconName } from '../../ui/icons';
import { useEffect, useRef } from 'preact/hooks';
import { openSummary } from './summarySheet';
import type { SummaryKind } from './summaryViews.types';

/** One accent per kind of figure, so the cards are not all blue. */
const TONES = [7, 6, 2, 3, 1, 4];

function Tile({
  icon,
  label,
  value,
  suffix = '',
  index,
  tone,
  onOpen,
}: {
  icon: IconName;
  label: string;
  value: number;
  suffix?: string;
  index: number;
  tone: number;
  onOpen: (card: HTMLElement) => void;
}) {
  const { locale } = useApp();
  const [v, ref] = useCountUp(value);
  return (
    <button
      type="button"
      class="summary-tile"
      aria-haspopup="dialog"
      data-tone={tone}
      style={{ '--i': index }}
      ref={ref as never}
      onClick={(e) => onOpen(e.currentTarget)}
    >
      <span class="summary-icon">
        <Icon name={icon} size={20} />
      </span>
      <b class="stat-value">
        {numberFmt(locale).format(v)}
        {suffix}
      </b>
      <span class="eyebrow">{label}</span>
    </button>
  );
}

/** The year in a few animated cards. */
export function SummaryCards({ bundle }: { bundle: WrappedBundle }) {
  const { t, locale } = useApp();
  const s = bundle.stats;
  const sheet = useRef<{ close(): void } | null>(null);
  // Leaving the page, or choosing another year, takes the sheet with it.
  useEffect(() => () => sheet.current?.close(), [bundle]);
  const open = (kind: SummaryKind) => (card: HTMLElement) => {
    sheet.current = openSummary(kind, card, { bundle, t, locale });
  };
  const tiles: { kind: SummaryKind; icon: IconName; label: string; value: number; suffix?: string }[] = [
    { kind: 'commits', icon: 'code', label: t('slide.commits'), value: s['volume.commits'] },
    { kind: 'days', icon: 'calendar', label: t('home.sum.days'), value: s['volume.activeDays'] },
    { kind: 'streak', icon: 'flame', label: t('s.streak.days'), value: s['streak.longest'] },
    { kind: 'repos', icon: 'globe', label: t('home.sum.repos'), value: s['volume.repos'] },
    { kind: 'langs', icon: 'sparkle', label: t('slide.languages'), value: s['code.langCount'] },
    { kind: 'badges', icon: 'award', label: t('slide.badges'), value: bundle.profile.badges.length },
  ];
  return (
    <section aria-label={t('home.sum.title')}>
      <h2 class="section-title">{t('home.sum.title')}</h2>
      <div class="summary-grid">
        {tiles.map((x, i) => (
          <Tile key={x.label} {...x} index={i} tone={TONES[i % TONES.length] as number} onOpen={open(x.kind)} />
        ))}
      </div>
    </section>
  );
}
