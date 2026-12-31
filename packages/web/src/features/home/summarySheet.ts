import type { TFn, WrappedBundle } from '@git-wrapped/core';
import { h as vnode, render } from 'preact';
import { Icon, type IconName } from '../../ui/icons';
import { openDetail } from '../../story/detail/detail';
import { h } from '../../story/shared/sheet';
import { dayLong, figures, monthLong, type Ctx } from '../../story/shared/ctx';
import { activeDays, resolveSummary, summaryView } from './summaryViews';
import type { SummaryKind } from './summaryViews.types';

const STATE = 'summarySheet';
/** The icon of each card, which its sheet carries in its head too. */
const ICONS: Record<SummaryKind, IconName> = {
  commits: 'code',
  days: 'calendar',
  streak: 'flame',
  repos: 'globe',
  langs: 'sparkle',
  badges: 'award',
};

/** The year as one small calendar per month, darker the more commits a day has. */
function calendar(x: Ctx): HTMLElement {
  const days = new Map(activeDays(x));
  const max = Math.max(1, ...days.values());
  const box = h('section', 'dt-blk dt-b-calendar');
  const grid = h('div', 'dt-cal');
  for (const ym of [...new Set([...days.keys()].map((d) => d.slice(0, 7)))]) {
    const [year = 0, month = 1] = ym.split('-').map(Number);
    const item = h('figure');
    const cells = h('div', 'dt-cal-days');
    for (let i = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; i > 0; i--) cells.append(h('span'));
    const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
    for (let d = 1; d <= length; d++) {
      const iso = `${ym}-${String(d).padStart(2, '0')}`;
      const n = days.get(iso) ?? 0;
      const cell = h('i');
      cell.dataset.level = String(n ? Math.ceil((n / max) * 4) : 0);
      cell.title = `${dayLong(x.locale, iso)} · ${x.t('u.commits', { n })}`;
      if (n) cell.dataset.to = `day:${iso}`;
      cells.append(cell);
    }
    item.append(h('figcaption', '', monthLong(x.locale, ym)), cells);
    grid.append(item);
  }
  box.append(grid);
  return box;
}

/** Makes the sheet grow out of the card that was pressed, instead of rising from the bottom. */
function growFrom(card: DOMRect): void {
  const sheet = document.querySelector<HTMLElement>('.dt-layer:not(.closing) .dt-sheet');
  if (!sheet || typeof sheet.animate !== 'function') return;
  sheet.getAnimations().forEach((a) => a.cancel());
  const to = sheet.getBoundingClientRect();
  const from = `translate(${card.left - to.left}px, ${card.top - to.top}px) scale(${card.width / to.width}, ${card.height / to.height})`;
  sheet.animate(
    [
      { transformOrigin: '0 0', transform: from, opacity: 0.3 },
      { transformOrigin: '0 0', transform: 'none', opacity: 1 },
    ],
    { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' },
  );
}

/** Opens the sheet of one card. Back, Escape and the cross close it, and the focus returns to the card. */
export function openSummary(
  kind: SummaryKind,
  card: HTMLElement,
  o: { bundle: WrappedBundle; t: TFn; locale: string },
): { close(): void } | null {
  const b = o.bundle;
  const x: Ctx = {
    b,
    s: b.stats,
    ...figures(o.locale, o.t),
    locale: o.locale,
    name: b.person.name,
    touch: matchMedia('(pointer: coarse)').matches,
  };
  const first = summaryView(x, kind);
  if (!first) return null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // An entry of its own in the history, so that "back" closes the sheet instead of leaving the page.
  history.pushState({ [STATE]: true }, '');
  let popped = false;
  const pop = () => {
    popped = true;
    sheet.close();
  };
  window.addEventListener('popstate', pop);
  const sheet = openDetail(document.body, first, {
    resolve: (key) => resolveSummary(x, key),
    t: x.t,
    locale: o.locale,
    reduce,
    origin: card,
    decorate: (v, el) => {
      const medal = el.querySelector('.dt-medal');
      if (medal && Object.hasOwn(ICONS, v.key)) {
        medal.replaceChildren();
        render(vnode(Icon, { name: ICONS[v.key as SummaryKind], size: 24 }), medal);
      }
      if (v.key === 'days') el.querySelector(':scope > .dt-blk')?.before(calendar(x));
    },
    onClose: () => {
      window.removeEventListener('popstate', pop);
      if (!popped && (history.state as Record<string, unknown> | null)?.[STATE]) history.back();
    },
  });
  if (!reduce) growFrom(card.getBoundingClientRect());
  return sheet;
}
